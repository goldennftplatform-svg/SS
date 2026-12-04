import React from 'react'

const COIN = {
  name: '$SCUPH',
  network: 'Solana',
  mint: '5CtD6uGSjSXj4jmGZZ3eBjymfvekinm2ksinCtaXTRiX',
  trix: 'https://trix.market/coin/5CtD6uGSjSXj4jmGZZ3eBjymfvekinm2ksinCtaXTRiX',
}

export default function TokenScreen(){
  const copy = async () => { try { await navigator.clipboard.writeText(COIN.mint) } catch {} }
  return <div>
    <div className="section-title"><h2>$SCUPH</h2><span className="badge">Community collectable</span></div>

    <div className="notice token-disclaimer" style={{marginBottom:12}}>
      <strong>Important:</strong> $SCUPH is an independent community meme/collectable coin on Solana. It is <strong>not</strong> game XP, coins, bones, a business payment, customer account, or ownership of the real-world SCUPH service business. No revenue sharing, profit rights, or investment-return promises.
    </div>

    <div className="grid-2">
      <div className="panel-card">
        <h3>Collectable Coin</h3>
        <p>This page is for the <strong>community coin</strong> — a way to show support and join the SCUPH adventure. It is separate from the game. Think of it as a collectable, not a game currency.</p>
        <ul className="list-clean">
          <li><strong>Name / Symbol:</strong> {COIN.name}</li>
          <li><strong>Network:</strong> {COIN.network}</li>
          <li><strong>Mint:</strong> <code style={{wordBreak:'break-all'}}>{COIN.mint}</code></li>
        </ul>
        <div className="hero-actions" style={{marginTop:12}}>
          <a className="primary-btn" href={COIN.trix} target="_blank" rel="noreferrer" style={{textDecoration:'none',display:'inline-block'}}>Open on Trix</a>
          <button className="ghost-btn" onClick={copy}>Copy Mint</button>
        </div>
        <p className="small" style={{marginTop:10}}>Always verify the mint address before interacting with any token.</p>
      </div>

      <div className="panel-card">
        <h3>Make Your Own Meme Art</h3>
        <p>Grab art from our posts, remix it, and make your own meme/community art around the SCUPH universe. Keep it fun, original to you, and respectful.</p>
        <div className="notice">Community creations are welcome. $SCUPH is for vibes, collecting, and showing support — not for promises, ownership, or financial expectations.</div>
        <h3 style={{marginTop:16}}>Risk Disclosure</h3>
        <p className="small">Meme coins are volatile and risky. You can lose all value. Do not treat $SCUPH as an investment, security, equity, or claim on any business. Verify official links and the mint address before interacting.</p>
      </div>
    </div>
  </div>
}
