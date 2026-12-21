# Orbipull paid roll program (development)

This Anchor program implements the **paid machine roll**. Its devnet deployment is initialized with a mock token and initially funded with 100 mock USDC in reserve. Live devnet rolls have verified payment, MagicBlock fulfillment, all three settlement transfers, and lottery entries. The Android machine now signs a `roll` transaction through Mobile Wallet Adapter and reads these onchain tickets. Devnet is unpaused for mobile testing. The Bun `/draws` API remains an independent free demo; the machine no longer calls it. Mainnet paid rolls are disabled.

## Rules encoded in Rust

- The player signs one `roll(nonce)` transaction transferring **1,000,000 base units** of a six-decimal token to the program vault. For mainnet this must be the canonical USDC mint `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`.
- MagicBlock Solana VRF supplies verified randomness through a scoped callback. The queue is the published base-layer `DEFAULT_QUEUE`. `settle` accepts only that callback identity and executes three token transfers atomically: 0.40–0.95 USDC to the player, 0.20 USDC to the owner account, and 0.20 USDC to the lottery account.
- Tier odds are Spark 70%, Orbit 20%, Nova 8%, Eclipse 2%. A second domain-separated sample picks an inclusive cent value uniformly within that tier. Rejection sampling avoids modulo bias. The onchain `Ticket` records the payer, nonce, odds version, paid amount, tier, payout, VRF bytes, and timestamps. Transaction signatures are in the chain ledger; they are not account fields.
- The program locks **1.35 USDC** per pending request and rejects rolls unless the vault can back the maximum payout and fixed allocations. Reserve starts paused. The admin may withdraw only unencumbered funds. If the oracle has not fulfilled after 24 hours, anyone can call `expire_roll`, then the payer can call `refund` for the full 1 USDC. A later callback cannot settle that refunded ticket.

## Shared MagicBlock lottery

This changes the ticket layout and initialization accounts. Use a fresh development deployment. Supply two fresh signing token accounts for the reserve and lottery at initialization. The game PDA controls both. Only the reserve supports admin withdrawals. The Bun demo is independent and its tickets cannot claim funds.

1. On Solana anyone can call `open_round(id)` once per global 48-hour period. Use chain time, `id = floor(unix_seconds / 172800)`. The round PDA seeds are `["round", id as little-endian i64]`. Include it in each paid roll. A pending ticket belongs to its request period even if fulfillment arrives later.
2. Every settled ticket earns one zero-based entry in settlement order. Index `RollSettled` by round and entry to find its player and nonce. An expired request earns no entry. Expiry after 24 hours leaves the refund reserved so an absent player cannot hold up the round.
3. Once the period ends and pending reaches zero, the admin calls `delegate_round(id, validator)` on Solana for each nonempty round. Choose the trusted MagicBlock validator for the target network. Only the round is delegated. The token accounts and tickets stay on Solana.
4. On that validator's Ephemeral Rollup a fee payer calls `request_winner` using `DEFAULT_EPHEMERAL_QUEUE`. The SDK's scoped signer check authenticates the `select_winner` callback. The program samples an entry uniformly, stores the VRF bytes and entry in the round, and emits `WinnerSelected`. A second request or callback is rejected.
5. After the phase becomes Drawn, a fee payer calls `publish_winner` on the rollup. Wait for commit and undelegation to restore program ownership on Solana. Match the round and winning entry against a settled ticket. The player signs `claim_prize` on Solana to collect exactly `entries × 200000` base units into their own token account. A successful transfer marks the ticket claimed and emits `PrizePaid`.

These instructions need transaction callers. No keeper or automatic payment service is running. A stalled lottery VRF or failed return to Solana can delay a prize indefinitely. There is no admin redraw. Test recovery, queue availability, validator selection, authentication and payouts on devnet before funding.

## Build and deployment preparation

### Initialize the current devnet deployment

The Bun setup script is pinned to devnet program
`6JfQ21ZbYu486rf7FNA1hekPMHcnKCgAoiJGE6TQzus4`, mock mint
`6KX9DbdQrH1HYEaE7xfbf1S9ody29TxuUdjcuaN6qFr`, and admin
`FAdZ19bQaJbTfBaRTzkE8Ke91bCSaqneLwBMPGSLkXtJ`. These tokens are test assets,
not Circle USDC. It verifies the devnet genesis hash, executable program, mint
authority, six decimals, and the local initialize IDL before submitting anything.

From the repository root:

```sh
bun run devnet:init --check
bun run devnet:init --simulate
bun run devnet:init --execute
```

The default mode is `--check`, which only reads the chain. Simulation creates
local vault, lottery, and test-player key files but sends no transactions.
Execution uses `program/keys/devnet-admin.json` to sign and pay devnet rent/fees.
It creates the owner's and test player's token accounts, initializes the game and
two vaults, mints 100 mock USDC into reserve and 20 into the test player's account,
and transfers 0.05 devnet SOL to the test player. All operations are atomic in one
transaction. The game remains paused. Initialization uses the game's unique PDA,
so retries cannot repeat these funding operations. Existing matching game state
is reported without sending another transaction. A mismatched or unpaused game
causes the script to stop. Do not run this concurrently with program upgrades.

Local key files stay under ignored `program/keys/`; never share or commit them.
If confirmation times out, check the printed signature and rerun `--check`.
Successful setup does not validate VRF settlement or lottery claims, and does not
connect the Expo roll button to this program. Test those flows before unpausing.

### Test a paid devnet roll

After initialization, run from the repository root:

```sh
bun run devnet:roll --check
bun run devnet:roll --simulate
bun run devnet:roll --execute
bun test program/scripts/roll-state.test.ts
```

The script requires the built IDL at `program/target/idl/orbipull.json`, the initialized
game, and the local `devnet-admin.json` and `devnet-player.json` key files. It pins the
devnet genesis hash, program, and mock mint. Default mode is `--check` and sends no
transactions. Simulation also sends no transactions.

The first execution opens the current global round if necessary, unpauses, pays for
one roll from the test player, and re-pauses in a single atomic transaction. No
unpaused state is left between transactions. Oracle settlement is allowed while
paused. The script waits up to approximately two minutes for fulfillment, then
checks the ticket, permitted tier return, exact player/reserve/owner/lottery balances,
released reserve obligation, round pending count, and zero-based lottery entry.
It also checks confirmed request and fulfillment transaction metadata to prove the
1-mock-USDC debit and all three settlement transfers.

Before sending, it saves the nonce, ticket, signature, and baseline balances in
ignored `program/keys/devnet-roll.json`. Later runs resume that same roll rather than
buying another. If sending or confirmation times out, rerun `--check` or `--execute`.
A saved failed request requires inspection; the script will not automatically charge
again. Preserve the journal while a request is unresolved. Concurrent activity can
invalidate the isolated balance comparison; stop and inspect rather than interpreting
that as a successful test. A completed execution writes the public evidence to
`program/devnet-roll-result.json`.

The live test returned Nova / 0.75 mock USDC, allocated 0.20 each to the owner and
lottery, and added entry 0 to round 10404. The reserve ended at 99.85 mock USDC.
This verifies one real devnet callback, not statistical odds, 24-hour expiry/refund,
the later lottery winner/claim flow, or mobile wallet integration.

### Build tools

```sh
cargo test --manifest-path program/Cargo.toml --offline
cargo build-sbf --manifest-path program/programs/orbipull/Cargo.toml --arch v3
```

Use current Agave tools and platform-tools supporting sBPF v3 when building for
devnet. Older tools may default to a version rejected by the cluster.

The development program ID is `6JfQ21ZbYu486rf7FNA1hekPMHcnKCgAoiJGE6TQzus4`. Its generated local deployment key is in ignored `program/keys/orbipull-keypair.json`. Keep it private and backed up; use a multisig upgrade authority for any funded deployment. The program has been deployed on devnet. Use the setup commands above to inspect and initialize its test accounts. Test a complete VRF request/callback/refund cycle before unpausing. No mainnet deployment or real USDC funding has been performed.

The Android UI verifies the pinned devnet program/game destinations, wallet ownership,
price, and odds version. It requests wallet transaction signing, shows pending VRF state,
and verifies a settled ticket plus confirmed payout transfer metadata before revealing
the return and refreshing balances. Nonces and approved transactions persist across
retries. iOS/browser paid signing, expiry/refund UI, and the lottery claim flow remain
to be implemented. A wallet login message never authorizes token movement.

Do not accept real deposits before an independent security review, devnet end-to-end testing, and a tested recovery procedure. Review availability in each intended market before launch.

Sources: [MagicBlock VRF integration](https://github.com/magicblock-labs/solana-vrf/blob/main/README.md), [MagicBlock onchain dice](https://docs.magicblock.gg/pages/templates/onchain-dice), [MagicBlock ER overview](https://docs.magicblock.gg/pages/get-started/introduction/why-magicblock).
