# AnomaPay ShieldPay — 90-Second Video Pitch & Demo Script

**Target Track:** BNB Privacy Hackathon — AnomaPay Track ("Onchain Privacy Made Easy")
**Target Length:** 75–90 seconds (crisp, zero filler, real WASM outputs on screen)

---

## Scene-by-Scene Breakdown

### 0:00 – 0:15 | The Problem (Hook)
- **Visual:** Open **Tab 4: On-Chain Privacy X-Ray** (or start on Tab 2 showing the 4-row BNB Chain payroll CSV).
- **Narration:**
  > "When DAOs, Web3 teams, or AI agent operators pay contributors on BNB Smart Chain with standard ERC-20 transfers, every salary, recipient wallet, and treasury balance is leaked permanently on BscScan. AnomaPay ShieldPay fixes this in one click."

### 0:15 – 0:35 | Tab 1: Real WASM Vault & 135-Byte Pay Address
- **Visual:** Click **Tab 1: Vault & Pay Address**. Show the deterministic HKDF keyring, the 135-byte CRC32 Pay Address, and click **Encrypt AES-GCM Backup**.
- **Narration:**
  > "Under the hood, ShieldPay runs the real `@anomaorg/anoma-app-sdk` v2.0.1 Rust/WASM bindings locally in the browser. Every vault generates a single 135-byte CRC32-checked AnomaPay Pay Address combining authority, discovery, encryption, and nullifier keys — plus AES-GCM encrypted backups."

### 0:35 – 0:55 | Tab 2: Private Multi-Recipient Batch Payroll
- **Visual:** Switch to **Tab 2: Private Batch Payroll**. Toggle between the presets (**BNB Core Team (4)** / **AI Agent Swarm (3)**), show live CRC32 validation, click **Build Real WASM Shielded Batch**. Scroll briefly over the generated **WASM ActionTree Root**, **secp256k1 Authority Signature**, **Consumed Nullifiers**, **Created Commitments (including change-back)**, and click **Download Audit Receipt (.json)**.
- **Narration:**
  > "Paste or upload any CSV with USDC, USDT, or WBNB on BSC Mainnet or Testnet. ShieldPay validates every Pay Address, selects UTXOs, computes shielded change-back, and builds a real signed AnomaPay Parameters payload with opaque nullifiers, commitments, and a WASM ActionTree root — all exportable as a JSON audit receipt."

### 0:55 – 1:12 | Tab 4: On-Chain Privacy X-Ray
- **Visual:** Click **Inspect On-Chain Privacy X-Ray**. Highlight the side-by-side red BscScan exposure table vs. green AnomaPay shielded commitments and the **4/5 Sensitive Signals Cryptographically Hidden** summary.
- **Narration:**
  > "Our Privacy X-Ray compares what BscScan exposes versus what AnomaPay publishes on BNB Chain: sender, recipients, salaries, and treasury change are hidden, with honest disclosure of remaining block-level metadata."

### 1:12 – 1:30 | Tab 3: AI Agent Invoices & CLI
- **Visual:** Switch to **Tab 3: AI Agent Invoices** (generate an encrypted-memo invoice URL) and flash a terminal running `npm run demo`.
- **Narration:**
  > "Finally, autonomous AI agents can generate encrypted payment request URLs and run the exact same WASM payroll engine from our CLI (`npm run demo`). Open-source, MIT-licensed, and built for BNB Chain privacy."
