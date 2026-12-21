# Orbipull

<img src="assets/images/orbipull.png" alt="Orbipull mascot" width="112" />

Orbipull is an Expo and React Native gacha game for Solana Seeker. Players can connect a
wallet, rotate the 3D machine, hold to roll a demo pack, and view draw history linked to
their wallet. The app also shows mainnet USDC and SKR balances and a 48-hour lottery screen.

The $1 roll label is a **demo price**. The app currently takes no USDC and pays no USDC.
The live server selects one of three cosmetic prizes with equal probability. The tier
odds and USDC return ranges shown on the home screen are clearly marked as planned.
See [the distribution proposal](server/distribution.md) for the future paid model.

An [Anchor paid-roll program](program/README.md) is now in development. It uses MagicBlock
VRF for paid rolls and a shared 48-hour lottery. A MagicBlock Ephemeral Rollup selects the
winning entry, and the winner claims the prize on Solana. The program is deployed on devnet,
initialized with a custom six-decimal test mint, and funded with 100 mock USDC in reserve.
It remains paused; VRF settlement and lottery claims still need end-to-end verification.
The button and API remain a free demo until a funded deployment and wallet transaction flow
are verified end to end.

## Game server

Use Bun 1.3 or later. Run `bun install` at the repository root. Copy `server/.env.example` to
`server/.env` and `.env.example` to `.env` if the local files are missing.

- Put the Neon Postgres connection string, including SSL options, in `server/.env` as `DATABASE_URL`.
  Use a database role that can create tables for the migration. A pooled Neon URL works for the API.
- In the same private file set `UPSTASH_REDIS_REST_URL` to the HTTPS endpoint and
  `UPSTASH_REDIS_REST_TOKEN` to the read/write token. Restart the API after editing.
  The REST pair takes priority over an optional TCP `REDIS_URL` fallback.
  Without either configuration the game uses Postgres alone.
- The root `.env` contains only `EXPO_PUBLIC_API_URL`. Keep secrets out of the app and the public URL.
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
Seed Vault Wallet or another MWA wallet. The app reads the mainnet USDC and SKR balances
on connection and when returning to the foreground. Approve the sign-in message to access
draws and history. Disconnect in Profile to end the session. After installing the build,
use `bun run start:seeker` for JavaScript changes while connected by USB.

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
