# SPL settlement recovery

The checkout now uses `sweeping → settling → settled → submitted → confirmed`.

- `prepareSettlement` signs the 45,000 test-SCUPH transfer without broadcasting.
- SQLite commits the raw transaction, signature and last valid block height
  before the `settling` worker can broadcast. WAL uses `synchronous=FULL`.
- Each order includes a unique memo. Equal transfers sharing a blockhash cannot
  accidentally share a signature.
- A timeout or restart checks the saved signature and rebroadcasts only the
  saved bytes. Ethereum delivery waits for finalized Solana success.
- If an expired signature cannot be found in transaction history, or has a
  finalized failure, the order moves to `needs_review`. No replacement is
  signed automatically. The original evidence stays in the database.

## Deployment and operations

Run one checkout process per sponsor/database on persistent local storage.
Stop the old process, back up the SQLite database using SQLite backup tooling,
then start the updated process. Do not run old and new workers together.
The migration preserves completed history and pauses legacy `sweeping` orders:
their old implementation may already have broadcast a transfer without saving
its signature. Reconcile those before any further settlement.

For `needs_review`, inspect the saved signature on a history-capable Solana RPC,
the exact source/mint/destination/amount, and the order memo. Missing RPC history
alone does not justify another payment. Keep the companion reserved and do not
ask the player to pay again while reconciling.

Signed bytes and database backups stay backend-only. The public order response
exposes the signature but never signed raw transaction bytes.

## Verification and launch capacity

`npm test` in `mint/` includes disk reopen, timeout-after-broadcast, finalized
confirmation, uncertain expiry, legacy migration, gas reservation, and
same-blockhash distinct-order tests. These use deterministic test doubles;
the prior 200 live testnet mints predate this change.

This change addresses settlement recovery, not launch throughput certification.
Before game day, rehearse the updated hosted checkout with production-sized RPC
quotas, expected concurrent orders, restart/failure injection, durable database
backups and monitoring for oldest queued order, 429s and `needs_review`.
