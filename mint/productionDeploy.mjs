import fs from 'node:fs'
import { createRequire } from 'node:module'
import solc from 'solc'
import { ContractFactory, JsonRpcProvider, Wallet, getAddress } from 'ethers'

const require = createRequire(import.meta.url)
function required(name) {
  if (!process.env[name]) throw Error(`Configure ${name}`)
  return process.env[name]
}

const provider = new JsonRpcProvider(required('MAINNET_RPC_URL'))
if ((await provider.getNetwork()).chainId !== 1n) throw Error('MAINNET_RPC_URL must be Ethereum mainnet')
const deployer = new Wallet(required('MAINNET_DEPLOYER_KEY'), provider)
const admin = getAddress(required('MAINNET_ADMIN_SAFE'))
const attestor = getAddress(required('MAINNET_ATTESTOR'))
const name = process.env.MAINNET_COLLECTION_NAME || 'Olympus Companions'
const symbol = process.env.MAINNET_COLLECTION_SYMBOL || 'OLY'

const source = fs.readFileSync(new URL('./OlympusCompanionsOnchain.sol', import.meta.url), 'utf8')
const output = JSON.parse(solc.compile(JSON.stringify({
  language: 'Solidity',
  sources: { 'OlympusCompanionsOnchain.sol': { content: source } },
  settings: { evmVersion: 'paris', optimizer: { enabled: true, runs: 200 },
    outputSelection: { '*': { OlympusCompanionsOnchain: ['abi', 'evm.bytecode.object'] } } },
}), { import: path => ({ contents: fs.readFileSync(require.resolve(path), 'utf8') }) }))
const errors = output.errors?.filter(item => item.severity === 'error') ?? []
if (errors.length) throw Error(errors.map(item => item.formattedMessage).join('\n'))
const artifact = output.contracts['OlympusCompanionsOnchain.sol'].OlympusCompanionsOnchain
if (artifact.abi.some(item => item.type === 'function' && item.name === 'publicMint')) {
  throw Error('Refusing a production build with the direct test mint')
}
if (admin === deployer.address) throw Error('Use a separate deployment wallet')
const factory = new ContractFactory(artifact.abi, artifact.evm.bytecode.object, deployer)
const tx = await factory.getDeployTransaction(admin, attestor, name, symbol)
const gas = await provider.estimateGas({ ...tx, from: deployer.address })
const fees = await provider.getFeeData()
console.log(JSON.stringify({
  deployer: deployer.address, admin, attestor, estimatedGas: gas.toString(),
  maxFeePerGas: fees.maxFeePerGas?.toString() ?? null,
}, null, 2))
if (process.env.CONFIRM_MAINNET_DEPLOY !== 'YES') {
  console.log('Dry run only. Set CONFIRM_MAINNET_DEPLOY=YES to deploy.')
  process.exit(0)
}
const nft = await factory.deploy(admin, attestor, name, symbol)
await nft.waitForDeployment()
console.log(JSON.stringify({ contract: await nft.getAddress(), deployment: nft.deploymentTransaction()?.hash }, null, 2))
