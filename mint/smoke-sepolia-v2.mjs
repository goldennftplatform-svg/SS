import fs from 'node:fs'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import solc from 'solc'
const require = createRequire(import.meta.url)
const { Wallet, JsonRpcProvider, ContractFactory, Contract, getAddress, formatEther, keccak256 } = require('ethers')
import { companionMetadata } from '../scripts/companion-media.mjs'
import { recordIntent } from './record.mjs'

// Real Sepolia smoke test (v2): deploy EverpakDeployer + OlympusCompanionsOnchain, then deliver N mints.
// Required env: SEPOLIA_SPONSOR_KEY (funded), SEPOLIA_ATTESTOR_KEY (can be fresh), TRIX_SEPOLIA_RPC_URL or SEPOLIA_RPC_URL.
// Optional: SMOKE_WALLETS (default 20), SMOKE_PET_START (default 1), DRY_RUN=1.
const N = Math.max(1, Math.min(20, Number(process.env.SMOKE_WALLETS || 20)))
const PET_START = Math.max(1, Number(process.env.SMOKE_PET_START || 1))
const rpc = process.env.TRIX_SEPOLIA_RPC_URL || process.env.SEPOLIA_RPC_URL
if (!rpc) throw new Error('Missing TRIX_SEPOLIA_RPC_URL/SEPOLIA_RPC_URL')
if (!process.env.SEPOLIA_SPONSOR_KEY) throw new Error('Missing SEPOLIA_SPONSOR_KEY')
const provider = new JsonRpcProvider(rpc)
const net = await provider.getNetwork()
if (net.chainId !== 11155111n) throw new Error(`Expected Sepolia (11155111), got ${net.chainId}`)
const sponsor = new Wallet(process.env.SEPOLIA_SPONSOR_KEY, provider)
const attestor = process.env.SEPOLIA_ATTESTOR_KEY ? new Wallet(process.env.SEPOLIA_ATTESTOR_KEY) : Wallet.createRandom()
const sponsorAddr = await sponsor.getAddress()
const bal = await provider.getBalance(sponsorAddr)
console.log(JSON.stringify({ stage: 'preflight', chainId: String(net.chainId), sponsor: sponsorAddr, attestor: attestor.address, balEth: formatEther(bal), wallets: N, petStart: PET_START, dryRun: process.env.DRY_RUN === '1' }))
if (process.env.DRY_RUN === '1') process.exit(0)

function compile(sources) {
  const input = { language: 'Solidity', sources: Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, { content: v }])),
    settings: { evmVersion: 'paris', optimizer: { enabled: true, runs: 200 }, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } } }
  const output = JSON.parse(solc.compile(JSON.stringify(input), { import: (p) => {
    const local = new URL('./' + p.replace(/^.*[\\/]/, ''), import.meta.url)
    if (fs.existsSync(local)) return { contents: fs.readFileSync(local, 'utf8') }
    const oz = new URL('./node_modules/' + p, import.meta.url)
    if (fs.existsSync(oz)) return { contents: fs.readFileSync(oz, 'utf8') }
    return { error: 'missing ' + p }
  }}))
  const errors = (output.errors || []).filter(e => e.severity === 'error')
  if (errors.length) throw new Error(errors.map(e => e.formattedMessage).join('\n'))
  return output.contracts
}

const onchainSrc = fs.readFileSync(new URL('./OlympusCompanionsOnchain.sol', import.meta.url), 'utf8')
const deployerSrc = fs.readFileSync(new URL('./EverpakDeployer.sol', import.meta.url), 'utf8')
const compiled = compile({ 'OlympusCompanionsOnchain.sol': onchainSrc, 'EverpakDeployer.sol': deployerSrc })
const depArt = compiled['EverpakDeployer.sol'].EverpakDeployer
const colArt = compiled['OlympusCompanionsOnchain.sol'].OlympusCompanionsOnchain

const deployerFactory = new ContractFactory(depArt.abi, depArt.evm.bytecode.object, sponsor)
const deployer = await deployerFactory.deploy()
const deployerReceipt = await deployer.waitForDeployment()
const deployerAddr = await deployer.getAddress()
const deployerTx = deployer.deploymentTransaction()
console.log(JSON.stringify({ stage: 'deployed-everpak-deployer', deployer: deployerAddr, tx: deployerTx?.hash, block: (await deployerTx?.wait())?.blockNumber }))

const name = 'Olympus Companions'
const ticker = 'OLYMPUS'
const deployTx = await deployer.deploy(sponsorAddr, attestor.address, name, ticker)
const deployReceipt = await deployTx.wait()
const deployedEvent = deployReceipt.logs.map(l => { try { return deployer.interface.parseLog(l) } catch { return null } }).find(e => e?.name === 'Deployed')
const collectionAddr = deployedEvent?.args?.collection || (() => { throw new Error('Deployed event not found') })()
console.log(JSON.stringify({ stage: 'deployed-collection-v2', collection: collectionAddr, tx: deployReceipt.hash, block: deployReceipt.blockNumber, gasUsed: deployReceipt.gasUsed.toString() }))

const nft = new Contract(collectionAddr, colArt.abi, sponsor)
const results = []
for (let i = 0; i < N; i++) {
  const tokenId = PET_START + i
  const recipient = Wallet.createRandom().address
  const orderId = `sepolia-smoke-${randomUUID()}`
  // safe integer nonce, unique per run/token
  const nonce = Date.now() + i
  const { args, domain, types, message } = recordIntent({ chainId: 11155111, contract: collectionAddr, orderId, recipient, tokenId, nonce })
  const signature = await attestor.signTypedData(domain, types, message)
  const tx = await nft.deliver(...args, signature)
  const receipt = await tx.wait()
  const owner = await nft.ownerOf(tokenId)
  const ok = getAddress(owner) === getAddress(recipient)
  results.push({ i: i + 1, tokenId, recipient, orderId, tx: receipt.hash, block: receipt.blockNumber, gasUsed: receipt.gasUsed.toString(), owner, ok })
  console.log(JSON.stringify({ stage: 'delivered', ...results[results.length - 1] }))
  if (!ok) throw new Error(`owner mismatch token ${tokenId}`)
}
const totalGas = results.reduce((a, r) => a + BigInt(r.gasUsed), 0n)
console.log(JSON.stringify({ stage: 'done', ok: true, deployer: deployerAddr, collection: collectionAddr, attestor: attestor.address, sponsor: sponsorAddr, wallets: N, fixedSolSim: 0.005, totalMintGas: totalGas.toString(), avgMintGas: (totalGas / BigInt(N)).toString(), allOwned: results.every(r => r.ok), sample: results.slice(0, 3) }))
