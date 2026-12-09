# PixlPay

A mobile-first web app for the P2P.me protocol's USDC and UPI order flows, built on
[`@p2pdotme/sdk`](https://github.com/p2pdotme/p2pdotme-sdk).

**Test build only.** It runs on an offline sandbox or the Base Sepolia testnet. There is no mainnet
configuration and it cannot move real funds. Moving money with stablecoins outside authorised
channels can breach Indian foreign exchange law. Do not adapt this for real payments without legal
advice and the required registrations.

## Android test APK

Every push to `main` builds a debug APK in GitHub Actions. Open **Actions**, pick the latest "Android test APK" run and download `pixlpay-test-apk` under **Artifacts** (you need to be signed in to GitHub). Unzip it and install the `.apk`.

The APK runs the sandbox only, so no money moves. It is debug signed with a new key on each build, so uninstall the old one before installing a newer one.

## Run

```bash
bun install
bun run dev        # sandbox works with no configuration
bun run test && bun run typecheck && bun run lint && bun run build
```

## Screens

| Route | Purpose |
| --- | --- |
| `/` | Cash out: USDC to UPI |
| `/buy` | Buy: UPI to USDC |
| `/scan` | Scan or paste a merchant UPI QR |
| `/link` | Create a test invoice link |
| `/pay` | Checkout opened from that link |
| `/activity` | History, mode switch, wallet, limits |

## Testnet

Copy `.env.example` to `.env`, fill all four values, then choose Base Sepolia in Activity and
connect a browser wallet. The testnet adapter type-checks against the SDK but **has not been run
against deployed contracts**.

## Not included

- Mainnet.
- Embedded or gasless wallets. Browser wallets only.
- ZK identity verification.
- Card funding.

## Deploy

Import the repository into Vercel. `vercel.json` rewrites client routes to `index.html`.
