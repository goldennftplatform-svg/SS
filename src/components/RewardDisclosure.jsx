import React from 'react'

export const GAME_REWARD_NOTICE = 'Game coins are in-game reward tokens. They have no cash value and cannot be exchanged for $SCUPH.'

export default function RewardDisclosure() {
  return <dl className="reward-disclosure">
    <dt>What game rewards are</dt>
    <dd>Coins in SCŪPH SAFARI are virtual reward tokens used for features such as upgrades. Game coins and Pack Points can be spent in the Locker on gear packs with fixed contents. Pack Points, Forge Marks, bonus coins, tips, and contract rewards are game rewards too. Bones, XP, scores, badges, and gear are gameplay progress or unlocks.</dd>
    <dt>No cash value or redemption</dt>
    <dd>Game rewards are not cryptocurrency, money, gift cards, or wages. You cannot cash them out, sell or transfer them to another player or wallet, or redeem them for cash, crypto, goods, real-world services, or discounts. There is no exchange rate between game coins and $SCUPH.</dd>
    <dt>No wallet or token connection</dt>
    <dd>The game does not mint, award, or airdrop $SCUPH. Playing, completing levels, or earning a high score does not earn blockchain tokens. Holding $SCUPH does not credit your game balance or unlock game benefits. You do not need a wallet or $SCUPH to play.</dd>
    <dt>Separate from the service business</dt>
    <dd>Campaign jobs, tips, customer counts, and Business Ledger figures are simulated. Revenue, expenses, and profit in the game are not real invoices, business revenue, earnings, or payouts. Any real-world SCUPH service work, invoices, or payment arrangements are handled separately under their own terms.</dd>
  </dl>
}
