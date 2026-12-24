import test from 'node:test'
import assert from 'node:assert/strict'
import { canonicalSave, encodeSave, decodeSave, sha256Hex, hexBytes,
  encodeAnchorBytesCalldata, typedAnchorData } from '../src/game/saveAnchor.js'
import fixture from './fixtures/save-anchor.json' with { type: 'json' }

test('save blob round-trips through canonical gzip encoding', async () => {
  const save = { rev: 7, level: 4, z: [3, 1, 2], nested: { b: true, a: 'café 🐾' }, upgrades: { bike: 2 } }
  assert.equal(canonicalSave(save), canonicalSave({ upgrades: { bike: 2 }, nested: { a: 'café 🐾', b: true }, z: [3, 1, 2], level: 4, rev: 7 }))
  const blobHex = await encodeSave(save)
  assert.deepEqual(await decodeSave(blobHex), save)
  assert.equal(await sha256Hex(hexBytes(blobHex)), await sha256Hex(hexBytes(await encodeSave(save))))
})

test('client ABI calldata and EIP-712 domain match the deployed Sepolia registry', async () => {
  const { vector } = fixture
  assert.equal(encodeAnchorBytesCalldata(vector), vector.expectedCalldata)
  assert.equal(vector.expectedCalldata, vector.expectedInterfaceCalldata)
  assert.equal(vector.expectedCalldata.slice(0, 10), '0x1e19df53')
  const typed = typedAnchorData({ player: vector.player, saveHash: fixture.saveHash, nonce: 1,
    contract: '0x710e683AfF733f38a58a65CB1CC84Bb869CaEec1' })
  assert.equal(typed.domain.chainId, 11155111)
  assert.equal(typed.types.Anchor.length, 4)
  assert.equal(typed.message.saveHash, fixture.saveHash)
})
