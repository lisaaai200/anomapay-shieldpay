#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  deriveKeyringFromSeedHex,
  ensureSdk,
  exportKeyringJson,
  generateKeyring,
  isSupportedTokenSymbol,
  shortenHex,
  summarizeKeyring,
  validatePayAddress,
  type BscNetworkKey,
  type SupportedTokenSymbol,
} from "../core/sdk.ts";
import {
  buildShieldedPayrollBatch,
  parsePayrollCsv,
  validatePayrollRows,
} from "../core/payroll.ts";
import { encodeInvoiceUrl } from "../core/invoice.ts";

function getFlag(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

function printHelp(): void {
  console.log(`AnomaPay ShieldPay CLI — Private Payroll & AI Agent Payments on BNB Chain

Usage:
  npm run cli -- <command> [options]

Commands:
  keygen [--seed <hex>] [--salt <str>] [--json]
      Generate a new AnomaPay WASM keyring (or derive deterministically from --seed hex).

  validate <payAddress>
      Cryptographically validate & decode a 135-byte Base64URL AnomaPay Pay Address.

  invoice --pay <payAddress> --amount <amt> --token <USDC|USDT|WBNB> [--network bsc|bsc-testnet] [--memo <text>]
      Generate a shareable private payment request URL for humans or AI agents.

  payroll --file <path.csv> [--network bsc|bsc-testnet] [--vault-balance <amt>] [--seed <hex>] [--json]
      Parse CSV, validate all Pay Addresses, and build a real WASM shielded batch plan
      (sandbox-simulation mode; does not broadcast to mainnet).
`);
}

async function cmdKeygen(args: string[]): Promise<void> {
  await ensureSdk();
  const seedHex = getFlag(args, "--seed");
  const salt = getFlag(args, "--salt") ?? "anomapay-shieldpay-bsc-v1";
  const asJson = hasFlag(args, "--json");

  const keyring = seedHex
    ? await deriveKeyringFromSeedHex(seedHex, salt)
    : await generateKeyring();
  const summary = summarizeKeyring(keyring);

  if (asJson) {
    console.log(
      JSON.stringify(
        {
          mode: seedHex ? "deterministic-ikm" : "random",
          payAddress: summary.payAddress,
          payAddressByteLength: summary.payAddressByteLength,
          publicKeys: summary.publicKeys,
          warning: "Private keyring JSON omitted by default. Never share private keys.",
        },
        null,
        2
      )
    );
    return;
  }

  console.log("=== AnomaPay ShieldPay Keyring Generated ===");
  console.log("Derivation:              " + (seedHex ? "Deterministic (HKDF/IKM)" : "Random CSPRNG"));
  console.log("Pay Address (135 bytes): " + summary.payAddress);
  console.log("Authority Public Key:    " + summary.publicKeys.authorityPublicKey);
  console.log("Discovery Public Key:    " + summary.publicKeys.discoveryPublicKey);
  console.log("Encryption Public Key:   " + summary.publicKeys.encryptionPublicKey);
  console.log("Nullifier Commitment:    " + summary.publicKeys.nullifierKeyCommitment);
  console.log("");
  console.log("[SECURITY] Private key material (authority/discovery/encryption/nullifier/storage)");
  console.log("           is kept in memory only. Never share exported keyring JSON publicly.");
  // Touch exportKeyringJson to verify serialization works cleanly
  void exportKeyringJson(keyring);
}

async function cmdValidate(args: string[]): Promise<void> {
  await ensureSdk();
  const payAddress = args.find((a) => !a.startsWith("-"));
  if (!payAddress) {
    console.error("Error: Missing <payAddress>. Usage: npm run cli -- validate <payAddress>");
    process.exitCode = 1;
    return;
  }
  const res = validatePayAddress(payAddress);
  if (!res.valid || !res.hexKeys) {
    console.error("INVALID Pay Address: " + (res.error ?? "Unknown error"));
    process.exitCode = 1;
    return;
  }
  console.log("VALID AnomaPay Pay Address (CRC32 + 135-byte Base64URL verified)");
  console.log("  Authority Public Key:  " + res.hexKeys.authorityPublicKey);
  console.log("  Discovery Public Key:  " + res.hexKeys.discoveryPublicKey);
  console.log("  Encryption Public Key: " + res.hexKeys.encryptionPublicKey);
  console.log("  Nullifier Commitment:  " + res.hexKeys.nullifierKeyCommitment);
}

async function cmdInvoice(args: string[]): Promise<void> {
  await ensureSdk();
  const pay = getFlag(args, "--pay");
  const amount = getFlag(args, "--amount");
  const tokenRaw = (getFlag(args, "--token") ?? "USDC").toUpperCase();
  const networkRaw = (getFlag(args, "--network") ?? "bsc").toLowerCase();
  const memo = getFlag(args, "--memo");
  const label = getFlag(args, "--label");

  if (!pay || !amount) {
    console.error(
      "Error: --pay and --amount are required. Example: npm run cli -- invoice --pay <addr> --amount 250 --token USDC"
    );
    process.exitCode = 1;
    return;
  }
  if (!isSupportedTokenSymbol(tokenRaw)) {
    console.error("Error: Unsupported --token " + tokenRaw + ". Use USDC, USDT, or WBNB.");
    process.exitCode = 1;
    return;
  }
  const network: BscNetworkKey = networkRaw === "bsc-testnet" ? "bsc-testnet" : "bsc";
  const url = encodeInvoiceUrl({
    pay,
    amount,
    token: tokenRaw,
    network,
    memo,
    recipientLabel: label,
  });

  console.log("=== AnomaPay ShieldPay Private Payment Request ===");
  console.log("Network: " + network + (network === "bsc" ? " (chainId 56)" : " (chainId 97)"));
  console.log("Amount:  " + amount + " " + tokenRaw);
  console.log("Pay To:  " + shortenHex(pay, 16, 12));
  if (memo) console.log("Memo:    " + memo);
  console.log("URL:     " + url);
}

async function cmdPayroll(args: string[]): Promise<void> {
  await ensureSdk();
  const filePath = getFlag(args, "--file");
  if (!filePath) {
    console.error("Error: Missing --file <path.csv>.");
    process.exitCode = 1;
    return;
  }
  const networkRaw = (getFlag(args, "--network") ?? "bsc").toLowerCase();
  const network: BscNetworkKey = networkRaw === "bsc-testnet" ? "bsc-testnet" : "bsc";
  const seedHex = getFlag(args, "--seed");
  const vaultBalance = getFlag(args, "--vault-balance");
  const asJson = hasFlag(args, "--json");

  const absPath = resolve(process.cwd(), filePath);
  const csvText = readFileSync(absPath, "utf8");
  const rows = parsePayrollCsv(csvText);
  const validated = validatePayrollRows(rows, network);
  const invalid = validated.filter((r) => !r.valid);

  if (invalid.length > 0) {
    console.error("CSV validation failed (" + invalid.length + " invalid row(s)):");
    for (const row of invalid) {
      console.error("  Line " + row.lineNumber + " (" + row.name + "): " + row.error);
    }
    process.exitCode = 1;
    return;
  }

  const senderKeyring = seedHex
    ? await deriveKeyringFromSeedHex(seedHex)
    : await generateKeyring();

  let sandboxVaultBalances: Partial<Record<SupportedTokenSymbol, string>> | undefined;
  if (vaultBalance) {
    sandboxVaultBalances = {
      USDC: vaultBalance,
      USDT: vaultBalance,
      WBNB: vaultBalance,
    };
  }

  const result = await buildShieldedPayrollBatch({
    rows,
    senderKeyring,
    network,
    sandboxVaultBalances,
  });

  if (asJson) {
    console.log(
      JSON.stringify(
        {
          mode: result.mode,
          backendSubmitted: result.backendSubmitted,
          network: result.network,
          chainId: result.chainId,
          recipientCount: result.recipientCount,
          tokenSummaries: result.tokenSummaries,
          actionTreeRoot: result.actionTreeRoot,
          consumedResources: result.consumedResources,
          createdResources: result.createdResources,
          changeBackCount: result.changeBackCount,
          privacyComparison: result.privacyXRay.comparisonTable,
        },
        null,
        2
      )
    );
    return;
  }

  console.log("=== AnomaPay ShieldPay — Shielded Batch Payroll Summary ===");
  console.log("Mode:             " + result.mode + " (backendSubmitted: " + result.backendSubmitted + ")");
  console.log("Network:          " + result.networkName + " (chainId " + result.chainId + ")");
  console.log("Recipients:       " + result.recipientCount + " validated AnomaPay Pay Addresses");
  console.log("Action Tree Root: " + result.actionTreeRoot);
  console.log("Auth Signature:   " + shortenHex(result.authorizationSignatureHex, 18, 12));
  console.log("");
  console.log("--- Token Totals & Change-Back ---");
  for (const t of result.tokenSummaries) {
    console.log(
      "  " +
        t.token +
        ": Vault " +
        t.vaultBalanceFormatted +
        " -> Payout " +
        t.totalPayoutFormatted +
        " (" +
        t.recipientCount +
        " recipients) | Change-Back " +
        t.changeBackFormatted
    );
  }
  console.log("");
  console.log("--- Consumed Nullifiers (" + result.consumedResources.length + ") ---");
  for (const c of result.consumedResources) {
    console.log(
      "  [" + c.index + "] " + c.quantityFormatted + " " + c.token + " | Nullifier: " + c.nullifierHex
    );
  }
  console.log("");
  console.log("--- Created Commitments (" + result.createdResources.length + ", incl. " + result.changeBackCount + " change-back) ---");
  for (const cr of result.createdResources) {
    const tag = cr.kind === "change-back" ? "CHANGE" : "PAYOUT";
    console.log(
      "  [" +
        cr.index +
        "] [" +
        tag +
        "] " +
        cr.recipientName +
        " (" +
        cr.quantityFormatted +
        " " +
        cr.token +
        ") | Commitment: " +
        cr.commitmentHex
    );
  }
  console.log("");
  console.log("--- On-Chain Privacy X-Ray ---");
  for (const row of result.privacyXRay.comparisonTable) {
    console.log("  * " + row.field + ": " + row.anomaPayShielded);
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const cmd = args[0];
  if (!cmd || cmd === "--help" || cmd === "-h" || cmd === "help") {
    printHelp();
    return;
  }
  const rest = args.slice(1);
  switch (cmd) {
    case "keygen":
      await cmdKeygen(rest);
      break;
    case "validate":
      await cmdValidate(rest);
      break;
    case "invoice":
      await cmdInvoice(rest);
      break;
    case "payroll":
      await cmdPayroll(rest);
      break;
    default:
      console.error("Unknown command: " + cmd);
      printHelp();
      process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Error:", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
