import React from 'react'

export default function TokenScreen(){
  return <div>
    <div className="section-title"><h2>$SCUPH</h2><span className="badge">Independent community meme coin</span></div>
    <div className="notice token-disclaimer" style={{marginBottom:12}}>
      <strong>Important:</strong> $SCUPH is an independent community meme coin on Solana. It is not game XP, coins, bones, a business payment, customer account, or ownership of the real-world SCUPH service business. No revenue sharing, profit rights, or investment-return promises.
    </div>
    <div className="grid-2">
      <div className="panel-card">
        <h3>Token Information</h3>
        <ul className="list-clean">
          <li><strong>Name / Symbol:</strong> $SCUPH</li>
          <li><strong>Network:</strong> Solana</li>
          <li><strong>Positioning:</strong> Independent community meme coin</li>
          <li><strong>Total supply:</strong> 1,000,000,000 (selected)</li>
          <li><strong>Decimals:</strong> 6 (selected)</li>
          <li><strong>Launch model:</strong> Launchpad / fair launch (selected)</li>
          <li><strong>Supply policy:</strong> Fixed supply (selected)</li>
          <li><strong>Mint authority:</strong> Revoke after full supply is minted (selected)</li>
          <li><strong>Contract / mint address:</strong> Pending / not confirmed</li>
          <li><strong>Launchpad provider:</strong> Pending</li>
          <li><strong>Liquidity:</strong> Pending</li>
          <li><strong>Allocation plan:</strong> Pending</li>
          <li><strong>Freeze authority:</strong> Pending</li>
          <li><strong>Launch date/time:</strong> Pending</li>
          <li><strong>Explorer / launch / community links:</strong> Pending until confirmed</li>
        </ul>
      </div>
      <div className="panel-card">
        <h3>Pre-launch State</h3>
        <p>This page is informational only. No buy button, no wallet transaction, no token creation, and no fake market data are provided here.</p>
        <div className="notice">Before launch, only confirmed details should be shown. After verified launch, add only confirmed mint, explorer, launch platform, and official community links.</div>
        <h3 style={{marginTop:16}}>Risk Disclosure</h3>
        <p className="small">Meme coins are volatile and risky. You can lose all value. Do not treat $SCUPH as an investment, security, equity, or claim on any business. Verify all official links before interacting.</p>
      </div>
    </div>
  </div>
}
