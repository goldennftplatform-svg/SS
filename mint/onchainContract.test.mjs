import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import solc from 'solc'
import hardhat from 'hardhat'
import { BrowserProvider, ContractFactory, Wallet, id, keccak256, toUtf8Bytes } from 'ethers'

const require = createRequire(import.meta.url)
function artifact() {
  const source = fs.readFileSync(new URL('./OlympusCompanionsOnchain.sol', import.meta.url), 'utf8')
  const output = JSON.parse(solc.compile(JSON.stringify({
    language: 'Solidity',
    sources: { 'OlympusCompanionsOnchain.sol': { content: source } },
    settings: { evmVersion: 'paris', optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
  }), { import: path => ({ contents: fs.readFileSync(require.resolve(path), 'utf8') }) }))
  const errors = output.errors?.filter(item => item.severity === 'error') ?? []
  if (errors.length) throw Error(errors.map(item => item.formattedMessage).join('\n'))
  return output.contracts['OlympusCompanionsOnchain.sol'].OlympusCompanionsOnchain
}

test('on-chain contract stores image and returns OpenSea-readable data JSON', async () => {
  const provider = new BrowserProvider(hardhat.network.provider)
  const admin = await provider.getSigner()
  const attestor = Wallet.createRandom()
  const recipient = Wallet.createRandom().address
  const factory = new ContractFactory(artifact().abi, artifact().evm.bytecode.object, admin)
  const nft = await factory.deploy(await admin.getAddress(), attestor.address, 'Olympus Companions', 'OLY')
  await nft.waitForDeployment()
  const contract = await nft.getAddress()
  const orderId = 'onchain-test-1'
  const image = 'data:image/svg+xml;base64,PHN2Zy8+'
  const attributes = '[{"trait_type":"Species","value":"Dog"}]'
  const payload = {
    domain: { name: 'Olympus Companions', version: '1', chainId: 31337, verifyingContract: contract },
    types: { Mint: [
      { name: 'orderId', type: 'string' }, { name: 'recipient', type: 'address' },
      { name: 'tokenId', type: 'uint256' }, { name: 'nonce', type: 'uint256' },
      { name: 'imageHash', type: 'bytes32' }, { name: 'attributesHash', type: 'bytes32' },
    ] },
    message: {
      orderId, recipient, tokenId: 1, nonce: 1,
      imageHash: keccak256(toUtf8Bytes(image)), attributesHash: keccak256(toUtf8Bytes(attributes)),
    },
  }
  const signature = await attestor.signTypedData(payload.domain, payload.types, payload.message)
  await (await nft.deliver(orderId, recipient, 1, 1, image, attributes, signature)).wait()
  const uri = await nft.tokenURI(1)
  assert.match(uri, /^data:application\/json;base64,/)
  const metadata = JSON.parse(Buffer.from(uri.split(',')[1], 'base64').toString())
  assert.equal(metadata.image, image)
  assert.deepEqual(metadata.attributes, [{ trait_type: 'Species', value: 'Dog' }])
  assert.equal(await nft.ownerOf(1), recipient)
})
