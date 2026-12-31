import { getAddress, verifyTypedData } from 'ethers'
import { createPublicKey, verify } from 'node:crypto'
import { PublicKey } from '@solana/web3.js'
import { solanaCheckoutMessage } from '../src/game/solanaCheckoutIntent.js'

export const orderIntentTypes = {
  OrderIntent: [
    { name: 'orderId', type: 'string' },
    { name: 'pet', type: 'uint256' },
    { name: 'recipient', type: 'address' },
    { name: 'expiresAt', type: 'uint256' },
  ],
}
export function verifyOrderAuthorization(domain, request, now) {
  const { id, pet, recipient, signature, intentExpires, payer } = request
  if (typeof signature !== 'string' || !/^0x[0-9a-f]+$/i.test(signature))
    throw Error('Sign the checkout authorization with the recipient wallet')
  if (!Number.isSafeInteger(intentExpires) || intentExpires < now + 30000 || intentExpires > now + 15 * 60000)
    throw Error('Checkout authorization expired or has an invalid expiry')
  if (payer) {
    if (!/^0x[0-9a-f]{128}$/i.test(signature)) throw Error('Invalid Solana reservation signature')
    const publicKey = new PublicKey(payer)
    const key = createPublicKey({
      key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), publicKey.toBuffer()]),
      format: 'der', type: 'spki',
    })
    if (!verify(null, Buffer.from(solanaCheckoutMessage(request, domain.verifyingContract)), key,
      Buffer.from(signature.slice(2), 'hex'))) throw Error('Checkout authorization does not match the Solana payer')
    return
  }
  const recovered = getAddress(verifyTypedData(domain, orderIntentTypes, {
    orderId: id, pet, recipient, expiresAt: intentExpires,
  }, signature))
  if (recovered !== getAddress(recipient)) throw Error('Checkout authorization does not match the recipient')
}
