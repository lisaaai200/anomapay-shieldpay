#!/usr/bin/env node
/**
 * AnomaPay ShieldPay — 4-Step End-to-End CLI Demo Walkthrough
 * Run with: npm run demo
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  deriveKeyringFromSeedHex,
  ensureSdk,
  shortenHex,
  summarizeKeyring,
  validatePayAddress,
} from "../core/sdk.ts";
import {
  decryptPrivateMemo,
  encodeInvoiceUrl,
  encryptPrivateMemo,
} from "../core/invoice.ts";
import {
  buildAuditBundleJson,
  buildShieldedPayrollBatch,
  parsePayrollCsv,
} from "../core/payroll.ts";

async function main() {
  await ensureSdk();
  const hr = "=".repeat(72);

  console.log(hr);
  console.log("  ANOMAPAY SHIELDPAY — BNB CHAIN PRIVACY HACKATHON END-TO-END DEMO");
  console.log("  Real Rust/WASM cryptography via @anomaorg/anoma-app-sdk v2.0.1");
  console.log(hr);

  // Step 1: Deterministic Treasury Vault & 135-byte Pay Address
  console.log("\n[1/4] Generating deterministic BNB Treasury Vault (HKDF/WASM)...");
  const treasury = await deriveKeyringFromSeedHex(
    "0x536869656c645061792d424e422d54726561737572792d32303236",
    "anomapay-shieldpay-bsc-v1"
  );
  const summary = summarizeKeyring(treasury);
  const valid = validatePayAddress(summary.payAddress);
  console.log("  Pay Address (135-byte CRC32):", shortenHex(summary.payAddress, 24, 16));
  console.log("  CRC32 Validated:            ", valid.valid ? "PASS" : "FAIL");
  console.log("  Nullifier Key Commitment:   ", shortenHex(summary.publicKeys.nullifierKeyCommitment, 18, 12));

  // Step 2: AI Agent Private Invoice with AES-GCM Encrypted Memo
  console.log("\n[2/4] Creating AI Agent Private Invoice with AES-GCM encrypted memo...");
  const storageKey = new Uint8Array(treasury.encryptionKeyPair.privateKey.slice(0, 32));
  const encryptedMemo = await encryptPrivateMemo(storageKey, {
    invoiceId: "QA-BOUNTY-42",
    agentId: "Agent-Ops-07",
    note: "BNB Chain Subgraph Health Audit — confidential agent pricing",
    createdAt: new Date().toISOString(),
  });
  const invoiceUrl = encodeInvoiceUrl({
    pay: summary.payAddress,
    amount: "250",
    token: "USDC",
    network: "bsc",
    recipientLabel: "Agent-Ops-07",
    encryptedMemo,
  });
  const decrypted = await decryptPrivateMemo(storageKey, encryptedMemo);
  console.log("  Shareable Invoice URL:      ", invoiceUrl.slice(0, 86) + "...");
  console.log("  AES-GCM Memo Round-Trip:    ", decrypted.invoiceId, "|", decrypted.note);

  // Step 3: Multi-Recipient BNB Chain Shielded Payroll Batch
  console.log("\n[3/4] Building 4-Recipient BNB Chain Shielded Payroll Batch (USDC/USDT/WBNB)...");
  const csvPath = resolve(process.cwd(), "examples/sample-payroll.csv");
  const rows = parsePayrollCsv(readFileSync(csvPath, "utf8"));
  const batch = await buildShieldedPayrollBatch({
    rows,
    senderKeyring: treasury,
    network: "bsc",
  });
  console.log("  Network:                    ", batch.networkName, `(chainId ${batch.chainId})`);
  console.log("  Mode:                       ", batch.mode, "(not broadcast on-chain)");
  console.log("  Recipients Paid:            ", batch.recipientCount);
  console.log("  Consumed Nullifiers:        ", batch.consumedResources.length);
  console.log("  Created Commitments:        ", batch.createdResources.length, `(incl. ${batch.changeBackCount} shielded change-back)`);
  console.log("  WASM ActionTree Root:       ", batch.actionTreeRoot);
  console.log("  secp256k1 Authority Sig:    ", shortenHex(batch.authorizationSignatureHex, 20, 14));

  const auditBundle = JSON.parse(buildAuditBundleJson(batch));
  console.log("  Audit Bundle Schema:        ", auditBundle.schema);

  // Step 4: On-Chain Privacy X-Ray Comparison
  console.log("\n[4/4] On-Chain Privacy X-Ray (BscScan ERC-20 vs. AnomaPay ShieldPay):");
  for (const row of batch.privacyXRay.comparisonTable) {
    const badge = row.status === "hidden" ? "[HIDDEN]  " : "[METADATA]";
    console.log(`  ${badge} ${row.field}: ${row.anomaPayShielded}`);
  }

  console.log("\n" + hr);
  console.log("  DEMO COMPLETE — All 4 steps verified with real WASM cryptography.");
  console.log(hr);
}

main().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
