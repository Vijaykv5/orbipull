# Orbipull

<img src="assets/images/orbipull.png" alt="Orbipull mascot" width="112" />

Orbipull is an Expo and React Native gacha game for Solana Seeker. Players can connect a
wallet, rotate the 3D machine, approve a paid devnet roll, and view onchain tickets linked to
their wallet. The app also shows network-specific wallet balances and a Next draw countdown
using the Solana chain clock and the contract’s 48-hour lottery schedule.

Wallet cancellation is silent; other errors appear in a dismissible bottom-center toast.
After the hold completes, the machine zooms in and rotates around its capsules. It accelerates
after the wallet submits payment, then reveals the confirmed result with a burst of light and
particles at the output chute. The ball rolls out of the chute and rises to the center while
the machine fades; the tier and return appear below it after landing. Payment and settlement
show the machine animation without a loading screen or spinner.
The settled result keeps a full capsule visible with its tier and payout; the replay button
uses an icon with an accessible 1 USDC payment hint. Its 100 display capsules illustrate the odds
(70 cyan Spark, 20 blue Orbit, 8 purple Nova,
2 black/gold Eclipse). The revealed capsule always uses the settled onchain ticket's tier;
the decorative capsules do not select the result.

On Android devnet, holding the machine button prepares a **1 vUSDC** transaction for
wallet approval. The contract requests MagicBlock randomness and settles into Spark,
Orbit, Nova, or Eclipse. The UI reveals the contract's tier and return only after the
ticket settles and confirmed transaction metadata proves the transfers. vUSDC is a
custom test token with no real dollar value. Paid mainnet rolls are disabled.

An [Anchor paid-roll program](program/README.md) is now in development. It uses MagicBlock
VRF for paid rolls and a shared 48-hour lottery. A MagicBlock Ephemeral Rollup selects the
winning entry, and the winner claims the prize on Solana. The program is deployed on devnet,
initialized with a custom six-decimal test mint, and initially funded with 100 mock USDC in reserve.
A live devnet test verified payment, MagicBlock settlement, payouts, and a lottery entry.
Devnet is now unpaused for Android testing. A second roll through the exact mobile
client returned Spark / 0.44 vUSDC and created the next lottery entry. Expiry/refund,
lottery winner claims, and physical wallet approval still need end-to-end verification.

## Legacy demo server

The Bun API below retains the original free cosmetic demo. The devnet machine and
its ticket history now read and write Solana directly and do not call `/draws` or
require this server. Existing mainnet wallet sign-in still uses its login endpoints.

Use Bun 1.3 or later. Run `bun install` at the repository root. Copy `server/.env.example` to
`server/.env` and `.env.example` to `.env` if the local files are missing.

- Put the Neon Postgres connection string, including SSL options, in `server/.env` as `DATABASE_URL`.
  Use a database role that can create tables for the migration. A pooled Neon URL works for the API.
- In the same private file set `UPSTASH_REDIS_REST_URL` to the HTTPS endpoint and
  `UPSTASH_REDIS_REST_TOKEN` to the read/write token. Restart the API after editing.
  The REST pair takes priority over an optional TCP `REDIS_URL` fallback.
  Without either configuration the game uses Postgres alone.
- App env files contain `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_SOLANA_NETWORK`. Keep secrets out of the app and the public URL.
  For local web development set `WEB_ORIGIN` in the server file to the exact Expo browser origin.

Run these commands from the project root and leave the API running.

```bash
bun run db:migrate
bun run api
```

In another terminal check `curl http://127.0.0.1:3000/health`. For a USB-connected Seeker run
`bun run start:seeker`. It forwards port 3000 to the local API before starting Expo. Keep the
public app URL at `http://127.0.0.1:3000`. Run it again whenever the phone reconnects.
For a hosted API set the public URL to its HTTPS origin, configure the server bind address
with `HOST`, and restart Expo after changes. Before public deployment configure TLS, request
rate limits on login and draws, and a separate runtime database role with limited permissions.

### Data model and API

The versioned SQL in `server/migrations` runs transactionally and records applied names in
`game_migrations`. Add a new numbered migration for each schema change.

- `POST /challenge` issues a five-minute single-use nonce for a Solana address. `POST /session`
  verifies the Ed25519 signature of the shared login message. Only token hashes are stored.
  Send the returned bearer token on later requests. Sessions expire in 24 hours or on
  `DELETE /session`. The app keeps the token in memory.
- `POST /draws` takes a UUID v4 `requestId`. The server picks one of three equally likely
  prizes and records its name, color, round, server timestamp, wallet roll number and global
  ticket number. A retry with the same wallet and request ID returns the original result.
  Only pending request IDs are retained locally. Previous device-only tickets lack a verified
  wallet owner and stay untouched on the device.
- `GET /history` returns the newest 50 tickets, total, current entries and previous winning
  ticket. Pass `?before=<roll>` to fetch older entries. Each wallet starts its own 48-hour
  rounds on first sign-in. The next history read settles any completed nonempty rounds once
  and stores their winners in `round_results`. Redis caches pages for 120 seconds using wallet,
  roll count, round and cursor. Cache failures fall back to Postgres.
- To run integration tests set `TEST_DATABASE_URL` to a disposable Postgres database and
  optionally `TEST_REDIS_URL` to a disposable Redis instance, then run `bun run test:api`.
  The test creates schema and sample records. It skips without the test database URL.

## Development

For an Expo Go visual preview, run `bun install` and `bun run preview`, then press `a`.
For Seeker wallet access, enable USB debugging, connect the phone and approve the computer. With
the Android SDK and JDK installed, run:

```bash
bun install
bunx expo run:android --device
```

Use the development build for Android wallet access. Expo Go does not include
Solana Mobile Wallet Adapter. Tap **Connect wallet** and approve the account in
Seed Vault Wallet or another MWA wallet. The app reads balances for the configured network
on connection and when returning to the foreground. Devnet does not require a server
sign-in. Disconnect in Profile to end the session. After installing the build,
use `bun run start:seeker` for JavaScript changes while connected by USB.

### Wallet network

Set `EXPO_PUBLIC_SOLANA_NETWORK=devnet` or `mainnet` in your app environment.
An unset value defaults to mainnet; invalid values fail explicitly. For local testing,
`.env.development.local` is configured with:

```dotenv
EXPO_PUBLIC_SOLANA_NETWORK=devnet
```

Devnet queries `https://api.devnet.solana.com` for the mock mint
`6KX9DbdQrH1HYEaE7xfbf1S9ody29TxuUdjcuaN6qFr`. The balance is shown as, for
example, `20.00 USDC`. The demo intentionally uses the USDC label for the configured
devnet mock mint and hides network badges; these remain test tokens with no real dollar value. SKR is hidden on devnet because no devnet SKR mint is configured.
Mainnet queries the canonical USDC and SKR mints on the mainnet RPC. Android MWA
authorization and Phantom mobile connection requests use the same configured network.
Browser-wallet balance reads use the configured RPC independently of the wallet's own
selected network; the browser flow currently signs only a login message.

Fully reload the app and reconnect the wallet after changing this setting. For local
development, edit `.env.development.local`: it takes priority over `.env`. Production
builds can set `EXPO_PUBLIC_SOLANA_NETWORK=mainnet` in their build environment; Expo
does not load `.env.development.local` for production builds. This setting changes
wallet connections and balance reads; paid machine rolls are supported only on Android
devnet. Other platforms display balances but cannot approve a paid roll yet.

### Paid machine on Seeker

After installing dependencies, rebuild the development app once for native crypto:

```sh
ANDROID_HOME="$HOME/Library/Android/sdk" bunx expo run:android --device
```

Fund the connected wallet with the configured devnet vUSDC mint and devnet SOL for
ticket rent and VRF/network fees. Hold **Roll machine · 1 vUSDC**, then approve the
transaction in the wallet. The machine displays payment confirmation, pending
MagicBlock randomness, and payout verification before revealing the result. The
contract transfers the return to the wallet automatically. Tickets are fetched by
wallet from the program, and the Tickets screen links to each onchain account.

Pending roll data is stored per network/program/wallet before opening the wallet.
Android uses MWA `signAndSendTransactions`, so approval submits through the wallet.
**Resume roll** is a normal tap and queries the saved ticket. Returning to the app
automatically checks submitted tickets without opening another approval. If the wallet
submitted but its response was lost, the same ticket PDA recovers the result. Failed
or expired requests reuse the nonce for a fresh approval; that PDA prevents a second
payment for the same roll. Never clear pending storage to retry a payment.

The machine keeps animating during confirmation/randomness, shows errors in a bottom-center
toast, and retries payout indexing before reporting a failure. Home keeps the larger
interactive machine clear of history and tier rows. The attached **What’s inside?** tab at the upper-right edge of the roll button opens
a capsule grid with the four contract odds and return ranges. Tickets shows
the selected roll's return and the latest four returns below the card navigation.
Display ticket numbers use the round prefix and four digits from the original random
nonce, so they stay stable across refreshes; the actual lottery entry remains separate.
Tabs stay mounted, GL surfaces no longer remount on size changes, and the generated
machine mesh is cached in memory. Regression tests cover wallet return,
lost responses, background recovery, delayed indexing, and duplicate-payment prevention.

Admin keys are used only by local devnet scripts, never bundled in the app:

```sh
bun run devnet:game --check
bun run devnet:game --pause
bun run devnet:game --unpause
bun program/scripts/test-mobile-roll-devnet.ts
```

The mobile-client test uses the funded local test player, not the phone's wallet.
It resumes the same saved ticket on repeated execution. For the earlier isolated
`devnet:roll` test, pause the game first; that test temporarily unpauses and re-pauses
within one transaction. Live app use requires an unpaused devnet game.

Run `bun test src/utils/token-balances.test.ts` for network-routing and amount checks.

Other useful commands:

```bash
bun run start
bun run lint
bun run typecheck
bun run check
```

Application routes live in `src/app`. Shared design tokens live in `src/theme`.

## Brand assets

The color, typography, and icon direction from the design reference are documented in
`brand.md` and exposed through `src/theme`.

The Orbipull mascot is in `assets/images/orbipull.png`. The home screen uses it with the
Orbipull wordmark. The X banner is in `assets/images/orbipull-x-banner.png`.

The app automatically loads licensed Monument Extended files from `assets/fonts`. See `assets/fonts/README.md` for names and weights.
Hicon SVGs should be added individually to `assets/icons/hicon` as screens need them.
