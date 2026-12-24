// Compile and deploy ScuphSaveRegistry on Sepolia using the testnet sponsor.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import solc from 'solc'
import { Wallet, JsonRpcProvider, ContractFactory } from 'ethers'

const require = createRequire(import.meta.url)
const dir = path.dirname(fileURLToPath(import.meta.url))
const env = Object.fromEntries(fs.readFileSync(path.join(dir, '.env.testnet'), 'utf8')
  .split(/\r?\n/).filter(l => /^[A-Z0-9_]+=/.test(l))
  .map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)] }))

const rpcUrl = env.TRIX_SEPOLIA_RPC_URL || process.env.TRIX_SEPOLIA_RPC_URL
const source = fs.readFileSync(path.join(dir, 'ScuphSaveRegistry.sol'), 'utf8')
const compiled = JSON.parse(solc.compile(JSON.stringify({
  language: 'Solidity',
  sources: { 'ScuphSaveRegistry.sol': { content: source } },
  settings: { evmVersion: 'paris', optimizer: { enabled: true, runs: 200 },
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
}), { import: p => ({ contents: fs.readFileSync(require.resolve(p), 'utf8') }) }))
const errors = (compiled.errors || []).filter(e => e.severity === 'error')
if (errors.length) throw Error(errors.map(e => e.formattedMessage).join('\n'))
const artifact = compiled.contracts['ScuphSaveRegistry.sol'].ScuphSaveRegistry

const provider = new JsonRpcProvider(rpcUrl)
const deployer = new Wallet(env.SEPOLIA_SPONSOR_KEY, provider)
const factory = new ContractFactory(artifact.abi, artifact.evm.bytecode.object, deployer)
const contract = await factory.deploy(deployer.address)
await contract.waitForDeployment()
const address = await contract.getAddress()
const receipt = await provider.getTransactionReceipt(contract.deploymentTransaction().hash)
const out = {
  chainId: 11155111,
  address,
  deployer: deployer.address,
  txHash: contract.deploymentTransaction().hash,
  blockNumber: receipt.blockNumber,
  gasUsed: receipt.gasUsed.toString(),
  bytecodeBytes: Math.round(artifact.evm.bytecode.object.length / 2),
  abi: artifact.abi,
}
fs.writeFileSync(path.join(dir, 'sepolia-save-registry.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ ...out, abi: `${out.abi.length} entries` }, null, 2))
