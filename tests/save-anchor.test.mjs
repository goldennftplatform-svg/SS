import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { Wallet, Interface, verifyTypedData } from '../mint/node_modules/ethers/lib.esm/index.js'
import { canonicalSave, encodeSave, decodeSave, sha256Hex, hexBytes,
  typedAnchorData, encodeAnchorBytesCalldata } from '../src/game/saveAnchor.js'

const abi = JSON.parse(fs.readFileSync(new URL('../mint/sepolia-save-registry.json', import.meta.url), 'utf8')).abi
const iface = new Interface(abi)

test('save blob round-trips through canonical gzip encoding', async () => {
  const save = { rev: 7, level: 4, z: [3, 1, 2], nested: { b: true, a: 'café 🐾' }, upgrades: { bike: 2 } }
  assert.equal(canonicalSave(save), canonicalSave({ upgrades: { bike: 2 }, nested: { a: 'café 🐾', b: true }, z: [3, 1, 2], level: 4, rev: 7 }))
  const blobHex = await encodeSave(save)
  assert.equal(await sha256Hex(hexBytes(blobHex)), await sha256Hex(hexBytes(blobHex)))
  assert.deepEqual(await decodeSave(blobHex), save)
})

test('client ABI calldata and EIP-712 typed data match the Sepolia contract', async () => {
  const player = Wallet.createRandom()
  const blobHex = await encodeSave({ rev: 1, coins: 42 })
  const saveHash = await sha256Hex(hexBytes(blobHex))
  const nonce = 1
  const typed = typedAnchorData({ player: player.address, saveHash, nonce,
    contract: '0x710e683AfF733f38a58a65CB1CC84Bb869CaEec1' })
  const signature = await player.signTypedData(typed.domain, typed.types, typed.message)
  assert.equal(verifyTypedData(typed.domain, typed.types, typed.message, signature), player.address)
  const expected = iface.encodeFunctionData('anchorBytes', [player.address, blobHex, nonce, signature])
  assert.equal(encodeAnchorBytesCalldata({ player: player.address, blobHex, nonce, signature }), expected)
})
