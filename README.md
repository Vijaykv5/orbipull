# Seeker Lottery

Expo and React Native gacha prototype with local tickets and a read-only SOL balance.

## Development

For an Expo Go preview, run `bun install` and `bun run start`, then press `a`.
For Seeker wallet access, enable USB debugging, connect the phone and approve the computer. With
the Android SDK and JDK installed, run:

```bash
bun install
bunx expo run:android --device
```

Use the development build for Android wallet access. Expo Go does not include
Solana Mobile Wallet Adapter. Tap **Connect wallet** and approve the account in
Seed Vault Wallet or another MWA wallet. The app reads the mainnet SOL balance
on connection and when returning to the foreground. Rolls are free, require no
signature, and save tickets locally. Disconnect in Profile to clear the local
account. After installing the build, use `bun run start:dev` for JavaScript changes.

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

The app automatically loads licensed Monument Extended files from `assets/fonts`. See `assets/fonts/README.md` for names and weights.
Hicon SVGs should be added individually to `assets/icons/hicon` as screens need them.
