// Set scuph.eth contenthash on the ENSv2 permissioned resolver.
// Dry run by default. To broadcast: set ADMIN_MAINNET_KEY and pass --send.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const { Wallet, JsonRpcProvider } = createRequire(new URL('../mint/package.json', import.meta.url))('ethers')
const info = JSON.parse(readFileSync('artifacts/ens-scuph-contenthash.json', 'utf8'))
const admin = '0xFD295Fa6CdCA0927c1Ed8e6d98f2e3690C6fF419'
const rpc = process.env.MAINNET_RPC_URL || 'https://ethereum-rpc.publicnode.com'

console.log({
  cid: info.cid,
  gateway: info.gateway,
  ensName: info.ensName,
  to: info.to,
  contenthash: info.contenthash,
  data: info.data,
  admin,
})

if (!process.argv.includes('--send')) {
  console.log('Dry run. For MetaMask: send 0 ETH to', info.to, 'with the data field above.')
  process.exit(0)
}

const provider = new JsonRpcProvider(rpc, 1)
const key = process.env.ADMIN_MAINNET_KEY
assert.ok(key, 'ADMIN_MAINNET_KEY is required to send')
const signer = new Wallet(key, provider)
assert.equal(signer.address.toLowerCase(), admin.toLowerCase(), 'ADMIN_MAINNET_KEY is not the scuph.eth admin wallet')
const fee = await provider.getFeeData()
const gasLimit = await provider.estimateGas({ from: admin, to: info.to, data: info.data })
const tx = await signer.sendTransaction({ to: info.to, data: info.data, gasLimit, ...fee })
console.log('Sent', tx.hash, 'gasLimit', gasLimit.toString())
const receipt = await tx.wait()
console.log('Mined', receipt.status, receipt.blockNumber, 'fee wei', (receipt.gasUsed * receipt.gasPrice).toString())
