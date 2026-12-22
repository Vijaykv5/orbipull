![OrbiPull — a blue capsule mascot orbiting the OrbiPull wordmark](assets/images/orbipull-x-1500.png)

<p align="center">
  <strong>A pocket-sized capsule machine for Solana Seeker</strong><br>
  <br>
  <a href="https://github.com/Vijaykv5/orbipull/raw/refs/heads/main/downloads/OrbiPull-devnet.apk"><strong>↓ Download OrbiPull for Android (APK)</strong></a><br>
  <sub>Solana Seeker · ARM64 · Devnet test tokens only</sub><br>
  <br>
  <a href="https://explorer.solana.com/tx/2uZyGKMzLdzzQxMt2tUEBv53Eas3etGZYwvPvwsymTCavVBXZJDNDtRnpydEoiB82VB91ECgRwfTVARgTf8kbg8P?cluster=devnet">View a roll</a> ·
  <a href="https://explorer.solana.com/address/6JfQ21ZbYu486rf7FNA1hekPMHcnKCgAoiJGE6TQzus4?cluster=devnet">Devnet program</a> ·
  <a href="program/README.md">Game rules</a> ·
  <a href="DEVELOPMENT.md">Developer guide</a>
</p>

## What's inside?

Spin the 3D machine, hold **Roll**, and approve **1 vUSDC** in your wallet. The machine lights up as your capsule drops. Every settled roll also gives you one ticket in the shared **48-hour draw**.

| 🔹 Spark | 🔵 Orbit | 🟣 Nova | 🌑 Eclipse |
| :---: | :---: | :---: | :---: |
| 70% | 20% | 8% | 2% |

**Devnet only.** vUSDC is a test token with no cash value. Paid mainnet rolls are disabled.

## Follow a roll

[This devnet roll](program/devnet-roll-result.json) landed on **Nova**, returned **0.75 vUSDC**, and earned the first entry in round **10404**.

- **Capsule** — MagicBlock VRF supplies the randomness. The Anchor program calculates the tier and payout, and the app checks the transfers before revealing your capsule.
- **Draw** — The program uses a MagicBlock Ephemeral Rollup to pick a winning entry. Tickets and funds stay on Solana. The full draw and prize claim still need end-to-end testing.

## Try it on Seeker

Open the APK on your Seeker, tap **Install**, then launch **seeker-lottery**. Connect a wallet with devnet SOL and [test vUSDC](DEVELOPMENT.md#wallet-network). Open **Tickets** to check your rolls on Solana.

### Build from source

For a visual preview, run `bun install` and `bun run preview`, then press `a`.

For wallet play, set `EXPO_PUBLIC_SOLANA_NETWORK=devnet` in `.env.development.local`, connect your Seeker over USB, and run these commands with the Android SDK and JDK installed.

```sh
bun install
bunx expo run:android --device
```

---

[Development](DEVELOPMENT.md) · [Legacy demo server](DEVELOPMENT.md#legacy-demo-server) · [Brand guide](brand.md) · [Mascot](assets/images/orbipull.png) · [Banner](assets/images/orbipull-x-banner.png)
