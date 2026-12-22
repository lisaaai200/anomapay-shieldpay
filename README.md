# AnomaPay ShieldPay

**Private Payroll, Multi-Recipient Payouts & AI Agent Payment Studio on BNB Chain**

Built for the **BNB Privacy Hackathon — AnomaPay Track ("Onchain Privacy Made Easy")** using real Rust/WebAssembly cryptography from `@anomaorg/anoma-app-sdk` v2.0.1.

---

![AnomaPay ShieldPay Architecture](./docs/architecture.svg)

## Live Demo & Pitch Video

- Live web app (GitHub Pages): https://lisaaai200.github.io/anomapay-shieldpay/
- 77s pitch video: https://github.com/lisaaai200/anomapay-shieldpay/releases/download/v0.1.0/anomapay-shieldpay-demo.mp4
- Source: https://github.com/lisaaai200/anomapay-shieldpay

## The Problem

Paying contributors, bounty hunters, or autonomous AI agents on BNB Smart Chain with standard ERC-20 transfers (`transfer` / `disperseToken`) permanently exposes sensitive financial data on BscScan:

- **Employer treasury identity** and remaining balance are trivially trackable.
- **Every contributor's exact salary or bounty** is permanently public in `Transfer(from, to, value)` logs.
- **Team headcount, burn rate, and payout graph** can be scraped by competitors and coworkers.
- **Autonomous AI agents** negotiating task fees leak their pricing and counterparties on-chain.

## How AnomaPay ShieldPay Solves It

AnomaPay ShieldPay makes shielded multi-recipient payouts and agent invoicing effortless on BNB Chain (BSC Mainnet `chainId: 56` & BSC Testnet `chainId: 97`) using genuine `@anomaorg/anoma-app-sdk` v2.0.1 WASM primitives:

1. **WASM Vault & 135-Byte Pay Address (`src/core/sdk.ts`)**:
   - Generates random or deterministic HKDF/IKM keyrings (`createUserKeyring`, `createUserKeyringFromIkm`).
   - Encodes all 4 public keys (Authority, Discovery, Encryption, Nullifier Key Commitment) + CRC32 checksum into a single Base64URL AnomaPay Pay Address (`encodePayAddress`, `decodePayAddress`, `isValidPayAddress`).
   - Supports JSON backup/restore (`toUserKeyringJson` / `fromUserKeyringJson`) and AES-GCM encrypted backups (`encryptJson` / `decryptJson`).

2. **Private Multi-Recipient Payroll & Bounty Batch Engine (`src/core/payroll.ts`)**:
   - Parses CSV (`name,role,payAddress,amount,token`) for **USDC**, **USDT**, and **WBNB** on BNB Smart Chain (all 18 decimals on BSC).
   - Cryptographically validates every recipient Pay Address before building.
   - Orchestrates multi-recipient resource selection, automatic shielded change-back UTXOs, nonce derivation, and secp256k1 action authorization using real SDK classes: `TransferBuilder`, `ParametersDraftResolver`, `selectTransferResources`, `PayloadBuilder`, `Resource`, `NullifierKey`, and `ActionTree`.
   - Outputs real WASM nullifiers, commitments, ActionTree root, and backend-ready `Parameters` JSON.

3. **AI Agent Private Invoices (`src/core/invoice.ts`)**:
   - Encodes/decodes shareable payment request URLs (`?pay=...&amount=...&token=...&network=...&memo=...`) with optional AES-GCM encrypted memos (`encryptJson` / `decryptJson`).
   - Auto-detects `?pay=...` query links in the Web App and generates copyable CLI commands for autonomous agents.

4. **On-Chain Privacy X-Ray (`src/components/PrivacyXRayTab.tsx`)**:
   - Live side-by-side comparison of what BscScan exposes in a public ERC-20 payroll batch versus the opaque nullifiers, commitments, and ActionTree root produced by AnomaPay ShieldPay.

---

## Privacy Threat Model (Honest Disclosure)

| Signal | Public BNB Chain ERC-20 | AnomaPay ShieldPay | Status |
| :--- | :--- | :--- | :--- |
| **Sender / Treasury Identity** | Exposed `0x` address on BscScan | Hidden — only opaque nullifier hash(es) published | Hidden |
| **Recipient Addresses** | All `0x` addresses in calldata & logs | Hidden — encrypted to each recipient's Pay Address | Hidden |
| **Individual Salaries / Bounties** | Exact token values in `Transfer` events | Hidden inside resource commitments + ZK balance proof | Hidden |
| **Treasury Change-Back** | Remaining balance readable via `balanceOf()` | Hidden — indistinguishable change commitment | Hidden |
| **Action Arity & Timestamp** | Exact count & block time visible | Action size (N inputs / M outputs), block time & relayer remain visible | Metadata Remains |

---

## Sandbox Simulation vs. Live Proving Backend

> **Important Status Note:** This MVP executes **100% real local WebAssembly cryptography** via `@anomaorg/anoma-app-sdk` v2.0.1 (real keyrings, CRC32 Pay Addresses, resource commitments, nullifiers, ActionTree roots, secp256k1 signatures, and backend-compatible `Parameters` payloads).
>
> Vault input UTXOs are clearly labeled `mode: "sandbox-simulation"` (`backendSubmitted: false`). No mainnet funds are moved and no transactions are broadcast until connected to a live AnomaPay proving backend and BNB Chain Protocol Adapter deployment.

---

## Quickstart

### Prerequisites
- Node.js `>= 22`
- npm

### Install & Verify
```bash
npm install
npm run typecheck
npm test
npm run build
```

### Run the Web App
```bash
npm run dev
```

### Run the 4-Step End-to-End Demo (CLI)
```bash
npm run demo
```

### Run the AI Agent CLI
```bash
# Generate a deterministic AnomaPay keyring
npm run cli -- keygen --seed 0x11111111111111111111111111111111

# Validate & decode a Pay Address
npm run cli -- validate <payAddress>

# Create a private payment request URL
npm run cli -- invoice --pay <payAddress> --amount 250 --token USDC --memo "QA Bounty #7"

# Run real WASM shielded batch payroll on the 4-row BNB Chain sample CSV
npm run cli -- payroll --file examples/sample-payroll.csv
```

---

## Project Structure

```text
src/
├── core/
│   ├── sdk.ts          # Singleton WASM init, keyrings, Pay Address validation, BSC 56/97 token registry
│   ├── payroll.ts      # CSV parser, WASM shielded batch builder, ActionTree, Privacy X-Ray
│   ├── invoice.ts      # Private payment request URLs + AES-GCM encrypted memos
│   └── sampleData.ts   # Sample 4-row BNB Chain team/agent payroll CSV
├── cli/
│   └── shieldpay.ts    # Autonomous agent & developer CLI (keygen, validate, invoice, payroll)
└── components/
    ├── VaultTab.tsx    # Tab 1: Vault & Pay Address + JSON / AES-GCM backup
    ├── PayrollTab.tsx  # Tab 2: Private Batch Payroll + real WASM outputs
    ├── InvoiceTab.tsx  # Tab 3: AI Agent Invoices + URL auto-decode
    └── PrivacyXRayTab.tsx # Tab 4: Side-by-side BscScan vs. AnomaPay Privacy X-Ray
examples/
└── sample-payroll.csv  # 4-row realistic BNB Chain payroll with real Pay Addresses
tests/
├── sdk.test.ts
├── payroll.test.ts
├── invoice.test.ts
└── cli.test.ts
```

## Hackathon Docs

- [Architecture Diagram](./docs/architecture.svg)
- [90-Second Video Pitch & Demo Script](./docs/DEMO_SCRIPT.md)
- [HackQuest Submission Checklist](./docs/SUBMISSION_CHECKLIST.md)

## License

MIT License — see [LICENSE](./LICENSE).
