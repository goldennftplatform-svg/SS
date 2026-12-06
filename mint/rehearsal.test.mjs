import test from 'node:test'
import assert from 'node:assert/strict'
import hardhat from 'hardhat'
import { BrowserProvider, Wallet, ZeroAddress } from 'ethers'
import { deploy, metadataRoot, mockAuthorization } from './rehearsal.mjs'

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
