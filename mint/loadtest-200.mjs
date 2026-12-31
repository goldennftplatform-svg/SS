import fs from 'node:fs'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from '@solana/web3.js'
import { getAccount } from '@solana/spl-token'
import { Wallet, JsonRpcProvider, Contract, formatEther } from 'ethers'

// Real devnet/Sepolia checkout soak: 10 new signing/payment wallets, 20 orders each.
// Never auto-repeat an uncertain payment. Public evidence is separate from local keys.
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const env = Object.fromEntries(fs.readFileSync('.env.testnet', 'utf8').split(/\r?\n/)
  .filter(l => /^[A-Z0-9_]+=/.test(l)).map(l => {
    const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)]
  }))
const reportFile = 'loadtest-200-proof.json'
const keyFile = 'loadtest-200-wallets.json'
if (fs.existsSync(reportFile) || fs.existsSync(keyFile)) throw Error('Existing run found. Inspect its evidence before starting another run.')
const sol = new Connection(env.SOLANA_RPC_URL, 'confirmed')
const evm = new JsonRpcProvider(env.SEPOLIA_RPC_URL || env.TRIX_SEPOLIA_RPC_URL)
const sponsor = new Wallet(env.SEPOLIA_SPONSOR_KEY, evm)
const source = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(env.DEVNET_SCUPH_SOURCE_KEY)))
const fixture = JSON.parse(fs.readFileSync('devnet-scuph.json', 'utf8'))
const nft = new Contract(env.SEPOLIA_CONTRACT, [
  'function ownerOf(uint256) view returns(address)',
  'function tokenURI(uint256) view returns(string)',
], evm)
const report = { startedAt: new Date().toISOString(), state: 'preflight', plannedWallets: 10,
  plannedMintsPerWallet: 20, plannedMints: 200, networks: ['solana-devnet', 'ethereum-sepolia'],
  contract: env.SEPOLIA_CONTRACT, fakeScuphMint: fixture.mint, wallets: [], orders: [] }
const save = () => {
  fs.writeFileSync(reportFile + '.tmp', JSON.stringify(report, null, 2) + '\n')
  fs.renameSync(reportFile + '.tmp', reportFile)
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
let service
async function api(path, body) {
  const response = await fetch('http://127.0.0.1:8789/api/test-orders' + path, {
    method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(90000),
  })
  const data = await response.json()
  if (!response.ok) throw Error(`Checkout ${response.status}: ${data.error}`)
  return data
}
const types = { OrderIntent: [
  { name: 'orderId', type: 'string' }, { name: 'pet', type: 'uint256' },
  { name: 'recipient', type: 'address' }, { name: 'expiresAt', type: 'uint256' },
] }
try {
  if ((await evm.getNetwork()).chainId !== 11155111n ||
      await sol.getGenesisHash() !== 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
    throw Error('Test networks required')
  report.startEth = formatEther(await evm.getBalance(sponsor.address))
  report.startSol = await sol.getBalance(source.publicKey) / 1e9
  const tokens = (await getAccount(sol, new PublicKey(fixture.sourceTokenAccount))).amount
  if (tokens < 200n * 45000000000n || report.startSol < 0.3) throw Error('Insufficient devnet fixture balance')
  if (Number(report.startEth) < 0.05) throw Error('Sepolia sponsor needs test ETH')
  console.log('PREFLIGHT', JSON.stringify({ eth: report.startEth, sol: report.startSol, scuph: String(tokens) }))
  // A fixed range makes unintended duplicate attempts easy to identify.
  for (let pet = 1000; pet < 1200; pet++) {
    try {
      await nft.ownerOf(pet)
    } catch (error) {
      if (error.code === 'CALL_EXCEPTION' && error.data && error.data !== '0x') continue
      throw error
    }
    throw Error(`Companion ${pet} already exists; choose a fresh range explicitly`)
  }
  const wallets = Array.from({ length: 10 }, () => ({ eth: Wallet.createRandom(), sol: Keypair.generate() }))
  fs.writeFileSync(keyFile, JSON.stringify(wallets.map(w => ({
    ethereum: { address: w.eth.address, privateKey: w.eth.privateKey },
    solana: { address: w.sol.publicKey.toBase58(), secretKey: Array.from(w.sol.secretKey) },
  })), null, 2), { flag: 'wx', mode: 0o600 })
  report.wallets = wallets.map((w, i) => ({ index: i + 1, ethereum: w.eth.address,
    solana: w.sol.publicKey.toBase58(), confirmed: 0 }))
  save()
  service = spawn(process.execPath, ['depositServer.mjs'], {
    cwd: process.cwd(), env: { ...process.env, ...env, REQUIRE_ORDER_INTENT: '1',
      PORT: '8789', HOST: '127.0.0.1', CHECKOUT_DB: 'loadtest-200.sqlite',
      TEST_ORDER_LIMIT: '200', ORDER_LIMIT: '200', MIN_GAS_RESERVE_ETH: '0.02' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  service.stderr.on('data', data => process.stderr.write(data))
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('Checkout startup timed out')), 90000)
    service.once('error', reject)
    service.once('exit', code => { clearTimeout(timeout); reject(Error(`Checkout exited ${code}`)) })
    service.stdout.on('data', data => {
      process.stdout.write(data)
      if (String(data).includes('Test checkout port')) { clearTimeout(timeout); resolve() }
    })
  })
  const funding = new Transaction()
  for (const wallet of wallets) funding.add(SystemProgram.transfer({
    fromPubkey: source.publicKey, toPubkey: wallet.sol.publicKey,
    lamports: 20 * Number(env.SOL_PRICE_LAMPORTS) + 2000000,
  }))
  report.fundingSignature = await sendAndConfirmTransaction(sol, funding, [source], { commitment: 'confirmed' })
  report.state = 'running'; save()
  for (let round = 0; round < 20; round++) {
    for (let group = 0; group < 2; group++) {
      const batch = []
      for (let offset = 0; offset < 5; offset++) {
        const index = group * 5 + offset
        const wallet = wallets[index]
        const id = randomUUID(), pet = 1000 + index * 20 + round
        const recipient = wallet.eth.address, intentExpires = Date.now() + 600000
        const signature = await wallet.eth.signTypedData({
          name: 'Olympus Checkout', version: '1', chainId: 11155111, verifyingContract: env.SEPOLIA_CONTRACT,
        }, types, { orderId: id, pet, recipient, expiresAt: intentExpires })
        const request = { id, pet, recipient, signature, intentExpires }
        const order = await api('', request)
        const row = { wallet: index + 1, round: round + 1, id, pet, recipient, state: order.state }
        report.orders.push(row); save()
        // Repeating the same signed request must return the same order/deposit.
        const repeat = await api('', request)
        if (repeat.id !== id || repeat.deposit !== order.deposit) throw Error('Order idempotency mismatch')
        row.idempotent = true
        const tx = new Transaction().add(SystemProgram.transfer({
          fromPubkey: wallet.sol.publicKey, toPubkey: new PublicKey(order.deposit), lamports: order.lamports,
        }))
        row.payment = await sendAndConfirmTransaction(sol, tx, [wallet.sol], { commitment: 'confirmed' })
        batch.push(row); save()
      }
      const deadline = Date.now() + 20 * 60 * 1000
      while (batch.some(row => !row.verified)) {
        if (Date.now() > deadline) throw Error('Batch timed out; inspect saved orders before any further payment')
        await delay(25000)
        for (const row of batch.filter(row => !row.verified)) {
          const order = await api('/' + row.id)
          row.state = order.state; row.scuphSig = order.scuphSig; row.hash = order.hash; save()
          if (['expired', 'needs_review'].includes(order.state)) throw Error(`Order ${row.id}: ${order.state}`)
          if (order.state !== 'confirmed') continue
          const receipt = await evm.getTransactionReceipt(order.hash)
          const owner = await nft.ownerOf(row.pet)
          const uri = await nft.tokenURI(row.pet)
          const metadata = JSON.parse(Buffer.from(uri.split(',')[1], 'base64').toString('utf8'))
          const settlement = await sol.getParsedTransaction(order.scuphSig, {
            commitment: 'finalized', maxSupportedTransactionVersion: 0,
          })
          const transfer = settlement?.transaction.message.instructions.find(ix =>
            ix.parsed?.type === 'transferChecked' && ix.parsed.info.mint === fixture.mint &&
            ix.parsed.info.source === fixture.sourceTokenAccount &&
            ix.parsed.info.destination === fixture.treasuryTokenAccount &&
            ix.parsed.info.tokenAmount.amount === '45000000000' &&
            ix.parsed.info.tokenAmount.decimals === 6)
          if (receipt?.status !== 1 || owner.toLowerCase() !== row.recipient.toLowerCase() ||
              settlement?.meta?.err !== null || !transfer || !metadata.field_log ||
              !String(metadata.image).startsWith('data:image/gif;base64,'))
            throw Error(`Verification mismatch for ${row.pet}`)
          Object.assign(row, { verified: true, owner, gasUsed: String(receipt.gasUsed),
            scuphBaseUnits: '45000000000', hasGif: true, hasFieldLog: true })
          report.wallets[row.wallet - 1].confirmed++
          save()
          console.log('VERIFIED', JSON.stringify({ wallet: row.wallet, pet: row.pet, hash: row.hash,
            completed: report.orders.filter(o => o.verified).length, planned: 200 }))
        }
      }
    }
  }
  report.state = 'passed'
} catch (error) {
  report.state = 'stopped'
  report.error = error.message
  process.exitCode = 1
  console.error('STOPPED', error.message)
} finally {
  service?.kill()
  report.finishedAt = new Date().toISOString()
  report.confirmed = report.orders.filter(row => row.verified).length
  save()
  console.log('RESULT', JSON.stringify({ state: report.state, confirmed: report.confirmed, error: report.error }))
}
