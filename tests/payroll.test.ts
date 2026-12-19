import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  InsufficientResourcesError,
  buildAuditBundleJson,
  buildPrivacyAuditMarkdown,
  buildShieldedPayrollBatch,
  parsePayrollCsv,
  validatePayrollRows,
} from "../src/core/payroll.ts";
import { PAYROLL_PRESETS } from "../src/core/sampleData.ts";
import {
  deriveKeyringFromSeedHex,
  generateKeyring,
  summarizeKeyring,
} from "../src/core/sdk.ts";

const sampleCsvPath = resolve(process.cwd(), "examples/sample-payroll.csv");
const sampleCsv = readFileSync(sampleCsvPath, "utf8");

describe("Private Multi-Recipient Payroll Batch Engine", () => {
  it("parses and cryptographically validates examples/sample-payroll.csv", async () => {
    const rows = parsePayrollCsv(sampleCsv);
    expect(rows).toHaveLength(4);

    const validated = validatePayrollRows(rows, "bsc");
    expect(validated.every((r) => r.valid)).toBe(true);
    expect(validated.map((r) => r.tokenSymbol)).toEqual(["USDC", "USDC", "USDT", "WBNB"]);
  });

  it("rejects CSV rows with invalid AnomaPay Pay Addresses", async () => {
    const badCsv = [
      "name,role,payAddress,amount,token",
      "Bad Actor,Engineer,corruptedPayAddress123,100,USDC",
    ].join("\n");

    const rows = parsePayrollCsv(badCsv);
    const validated = validatePayrollRows(rows, "bsc");
    expect(validated[0].valid).toBe(false);
    expect(validated[0].error).toMatch(/Invalid AnomaPay Pay Address/i);

    const sender = await generateKeyring();
    await expect(
      buildShieldedPayrollBatch({ rows, senderKeyring: sender, network: "bsc" })
    ).rejects.toThrow(/validation failed/i);
  });

  it("throws InsufficientResourcesError when sandbox vault balance is too low", async () => {
    const sender = await generateKeyring();
    const recipient = await generateKeyring();
    const rows = [
      {
        lineNumber: 2,
        name: "Alice",
        role: "Dev",
        payAddress: summarizeKeyring(recipient).payAddress,
        amount: "5000",
        token: "USDC",
      },
    ];

    await expect(
      buildShieldedPayrollBatch({
        rows,
        senderKeyring: sender,
        network: "bsc",
        sandboxVaultBalances: { USDC: "1000" },
      })
    ).rejects.toThrow(InsufficientResourcesError);
  });

  it("builds a real WASM shielded batch with nullifiers, commitments, action tree root, change-back & privacy X-Ray", async () => {
    const sender = await deriveKeyringFromSeedHex(
      "0x9999999999999999999999999999999999999999999999999999999999999999",
      "test-treasury"
    );
    const rows = parsePayrollCsv(sampleCsv);

    const result = await buildShieldedPayrollBatch({
      rows,
      senderKeyring: sender,
      network: "bsc",
    });

    expect(result.mode).toBe("sandbox-simulation");
    expect(result.backendSubmitted).toBe(false);
    expect(result.chainId).toBe(56);
    expect(result.recipientCount).toBe(4);

    // 3 distinct tokens (USDC, USDT, WBNB) => 3 consumed sandbox UTXOs & 3 change-back outputs
    expect(result.consumedResources).toHaveLength(3);
    expect(result.createdResources).toHaveLength(7);
    expect(result.changeBackCount).toBe(3);

    // Real 32-byte hex digests from WASM
    expect(result.actionTreeRoot).toMatch(/^[0-9a-f]{64}$/);
    expect(result.authorizationSignatureHex).toMatch(/^0x[0-9a-f]+$/);
    for (const c of result.consumedResources) {
      expect(c.nullifierHex).toMatch(/^[0-9a-f]{64}$/);
      expect(c.commitmentHex).toMatch(/^[0-9a-f]{64}$/);
    }
    for (const cr of result.createdResources) {
      expect(cr.commitmentHex).toMatch(/^[0-9a-f]{64}$/);
    }

    // Serialized Parameters payload ready for backend
    const parsedPayload = JSON.parse(result.parametersPayloadJson);
    expect(parsedPayload.resources).toHaveLength(10);

    // Privacy X-Ray populated from real batch data
    expect(result.privacyXRay.exposedOnPublicBsc.recipientsVisible).toHaveLength(4);
    expect(result.privacyXRay.visibleOnAnomaPayShielded.actionTreeRoot).toBe(
      result.actionTreeRoot
    );
    expect(result.privacyXRay.visibleOnAnomaPayShielded.consumedNullifiers).toHaveLength(3);
    expect(result.privacyXRay.visibleOnAnomaPayShielded.createdCommitments).toHaveLength(7);
  });
  it("validates all built-in payroll presets and builds BSC Testnet (97) audit bundles", async () => {
    for (const preset of PAYROLL_PRESETS) {
      const rows = parsePayrollCsv(preset.csv);
      expect(rows.length).toBeGreaterThanOrEqual(3);
      const validated = validatePayrollRows(rows, "bsc-testnet");
      expect(validated.every((r) => r.valid)).toBe(true);
    }

    const sender = await generateKeyring();
    const agentRows = parsePayrollCsv(PAYROLL_PRESETS[1].csv);
    const result = await buildShieldedPayrollBatch({
      rows: agentRows,
      senderKeyring: sender,
      network: "bsc-testnet",
    });

    expect(result.chainId).toBe(97);
    expect(result.recipientCount).toBe(3);

    const audit = JSON.parse(buildAuditBundleJson(result));
    expect(audit.schema).toBe("anomapay-shieldpay-audit/v1");
    expect(audit.chainId).toBe(97);
    expect(audit.actionTreeRoot).toBe(result.actionTreeRoot);
    expect(audit.privacyScore.hiddenFields).toBe(4);
    expect(audit.privacyScore.totalFields).toBe(5);

    const md = buildPrivacyAuditMarkdown(result);
    expect(md).toContain("AnomaPay ShieldPay — On-Chain Privacy X-Ray Report");
    expect(md).toContain(result.actionTreeRoot);
    expect(md).toContain("4/5 sensitive fields cryptographically hidden");
  });
});
