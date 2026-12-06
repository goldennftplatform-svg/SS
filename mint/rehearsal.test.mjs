import test from 'node:test'
import assert from 'node:assert/strict'
import hardhat from 'hardhat'
import { BrowserProvider, Wallet, ZeroAddress, encodeBase58, id } from 'ethers'
import { deploy, metadataRoot, mockAuthorization, signPaidOrder } from './rehearsal.mjs'
import { matchSolTransfer, solQuote } from './nativeSol.mjs'
import { buildSolPurchase } from './scuphSwap.mjs'
import { settleTestOrder } from '../src/game/testSettlement.js'

test('SOL checkout buys exactly the same treasury credit and rejects a bare deposit', async () => {
  assert.throws(() => settleTestOrder('SOL', [{ kind: 'transfer', currency: 'SOL', amount: 45000 }]))
  const params = { decimals: 6, treasurySigner: encodeBase58(id('treasury signer')), treasuryTokenAccount: encodeBase58(id('destination')),
    apiKey: 'test', maxLamports: '1005' }
  const quote = { swapMode: 'ExactOut', slippageBps: 50, inputMint: 'So11111111111111111111111111111111111111112',
    outputMint: '5CtD6uGSjSXj4jmGZZ3eBjymfvekinm2ksinCtaXTRiX', outAmount: '45000000000',
    inAmount: '1000', otherAmountThreshold: '1005', routePlan: [{}] }
  const request = async (url, options) => {
    if (url.includes('/quote?')) {
      assert.equal(new URL(url).searchParams.get('amount'), quote.outAmount)
      return { ok: true, json: async () => quote }
    }
    assert.equal(JSON.parse(options.body).destinationTokenAccount, params.treasuryTokenAccount)
    assert.equal(JSON.parse(options.body).userPublicKey, params.treasurySigner)
    return { ok: true, json: async () => ({ swapTransaction: 'unsigned fixture', lastValidBlockHeight: 100 }) }
  }
  assert.equal((await buildSolPurchase(params, request)).scuphBaseUnits, quote.outAmount)
  await assert.rejects(buildSolPurchase({ ...params, maxLamports: '1004' }, request))
})

test('a mock 45,000 SCUPH order sponsors one ERC-721 for an unfunded buyer', async () => {
  const provider = new BrowserProvider(hardhat.network.provider)
  const sponsor = await provider.getSigner()
  const attestor = Wallet.createRandom()
  const recipient = Wallet.createRandom().address
  const nft = await deploy(sponsor, attestor.address)
  const params = { orderId: 'mock-0001', tokenId: 1, recipient, attestor, chainId: 31337,
    contract: await nft.getAddress() }
  for (const change of [{ amount: 44999 }, { amount: 45001 }, { currency: 'SOL' }, { chainId: 1 }]) {
    await assert.rejects(mockAuthorization({ ...params, ...change }))
  }
  const { args } = await mockAuthorization(params)
  await assert.rejects(nft.deliver.staticCall(args[0], ZeroAddress, ...args.slice(2)))
  assert.equal(await provider.getBalance(recipient), 0n)
  await (await nft.pauseMint()).wait()
  await assert.rejects(nft.deliver.staticCall(...args))
  await (await nft.resumeMint()).wait()
  const receipt = await (await nft.deliver(...args)).wait()
  assert.equal(receipt.from, await sponsor.getAddress())
  assert.ok(receipt.gasUsed > 0n)
  assert.equal(await nft.ownerOf(1), recipient)
  assert.equal(await nft.supportsInterface('0x80ac58cd'), true)
  assert.equal(await nft.tokenURI(1), `${metadataRoot}1.json`)
  assert.equal(await provider.getBalance(recipient, receipt.blockNumber), 0n)
  await assert.rejects(nft.deliver.staticCall(...args))
  const sameOrder = await mockAuthorization({ ...params, tokenId: 2 })
  await assert.rejects(nft.deliver.staticCall(...sameOrder.args))
  const wrongDomain = await mockAuthorization({ ...params, chainId: 11155111, tokenId: 2, orderId: 'mock-0002' })
  await assert.rejects(nft.deliver.staticCall(...wrongDomain.args))
})

test('only the quoted native transfer and memo authorize SOL delivery', async () => {
  const provider = new BrowserProvider(hardhat.network.provider)
  const attestor = Wallet.createRandom()
  const recipient = Wallet.createRandom().address
  const nft = await deploy(await provider.getSigner(), attestor.address)
  const params = { orderId: 'sol-test-0001', tokenId: 2, recipient, contract: await nft.getAddress(),
    lamports: 1234567, treasury: encodeBase58(id('test treasury')), expiresAt: Date.now() + 600000 }
  const quote = solQuote(params)
  const signature = '3'.repeat(88)
  const transfer = { programId: '11111111111111111111111111111111',
    parsed: { type: 'transfer', info: { source: 'payer', destination: params.treasury, lamports: params.lamports } } }
  const memo = { programId: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', parsed: quote.memo }
  const tx = { meta: { err: null }, blockTime: Math.floor(Date.now() / 1000),
    transaction: { signatures: [signature], message: { instructions: [transfer, memo] } } }
  for (const change of [{ lamports: 1234568 }, { tokenId: 3 }, { orderId: 'sol-test-0002' }, { recipient: Wallet.createRandom().address }]) {
    assert.throws(() => matchSolTransfer(solQuote({ ...params, ...change }), signature, tx))
  }
  assert.throws(() => matchSolTransfer(quote, signature, { ...tx, blockTime: Math.ceil(params.expiresAt / 1000) }))
  assert.throws(() => matchSolTransfer(quote, signature, { ...tx, meta: { err: 'failed' } }))
  const paid = matchSolTransfer(quote, signature, tx)
  const { args } = await signPaidOrder(paid, { ...params, attestor, chainId: 31337 })
  await (await nft.deliver(...args)).wait()
  assert.equal(await nft.ownerOf(2), recipient)
  assert.equal(await provider.getBalance(recipient), 0n)
  await assert.rejects(nft.deliver.staticCall(...args))
})
