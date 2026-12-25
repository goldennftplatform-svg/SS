import fs from 'node:fs'
import {createRequire} from 'node:module'
import solc from 'solc'
import hardhat from 'hardhat'
import { BrowserProvider, ContractFactory, Wallet } from 'ethers'

const require=createRequire(import.meta.url)
export async function localCollection(source=fs.readFileSync(new URL('./OlympusCompanionsOnchain.sol',import.meta.url),'utf8')) {
  if(hardhat.network.name!=='hardhat')throw Error('Rehearsals require in-memory Hardhat')
  const output=JSON.parse(solc.compile(JSON.stringify({
    language:'Solidity', sources:{'OlympusCompanionsOnchain.sol':{content:source}},
    settings:{evmVersion:'paris',optimizer:{enabled:true,runs:200},
      outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}},
  }),{import:path=>({contents:fs.readFileSync(require.resolve(path),'utf8')})}))
  const errors=output.errors?.filter(item=>item.severity==='error')??[]
  if(errors.length)throw Error(errors.map(item=>item.formattedMessage).join('\n'))
  const compiled=output.contracts['OlympusCompanionsOnchain.sol'].OlympusCompanionsOnchain
  const provider=new BrowserProvider(hardhat.network.provider)
  const admin=await provider.getSigner()
  const attestor=Wallet.createRandom()
  const factory=new ContractFactory(compiled.abi,compiled.evm.bytecode.object,admin)
  const nft=await factory.deploy(await admin.getAddress(),attestor.address,'Olympus Companions','OLY')
  const deployment=await nft.deploymentTransaction().wait()
  return {nft,provider,attestor,contract:await nft.getAddress(),gas:Number(deployment.gasUsed)}
}
