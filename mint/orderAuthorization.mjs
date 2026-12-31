import { getAddress, verifyTypedData } from 'ethers'

export const orderIntentTypes = {
  OrderIntent: [
    { name: 'orderId', type: 'string' },
    { name: 'pet', type: 'uint256' },
    { name: 'recipient', type: 'address' },
    { name: 'expiresAt', type: 'uint256' },
  ],
}
export function verifyOrderAuthorization(domain, { id, pet, recipient, signature, intentExpires }, now) {
  if (typeof signature !== 'string' || !/^0x[0-9a-f]+$/i.test(signature))
    throw Error('Sign the checkout authorization with the recipient wallet')
  if (!Number.isSafeInteger(intentExpires) || intentExpires < now + 30000 || intentExpires > now + 15 * 60000)
    throw Error('Checkout authorization expired or has an invalid expiry')
  const recovered = getAddress(verifyTypedData(domain, orderIntentTypes, {
    orderId: id, pet, recipient, expiresAt: intentExpires,
  }, signature))
  if (recovered !== getAddress(recipient)) throw Error('Checkout authorization does not match the recipient')
}
