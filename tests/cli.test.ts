import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

function runCli(args: string[]): string {
  return execFileSync("npx", ["tsx", "src/cli/shieldpay.ts", ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    timeout: 25000,
  });
}

describe("AnomaPay ShieldPay CLI Smoke Tests", () => {
  it("runs keygen --seed and validate end-to-end", () => {
    const out = runCli([
      "keygen",
      "--seed",
      "0xabcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789",
      "--json",
    ]);
    const parsed = JSON.parse(out);
    expect(parsed.mode).toBe("deterministic-ikm");
    expect(typeof parsed.payAddress).toBe("string");
    expect(parsed.payAddressByteLength).toBe(135);

    const valOut = runCli(["validate", parsed.payAddress]);
    expect(valOut).toContain("VALID AnomaPay Pay Address");
  });

  it("runs invoice and payroll --file examples/sample-payroll.csv", () => {
    const payOut = runCli([
      "payroll",
      "--file",
      "examples/sample-payroll.csv",
      "--json",
    ]);
    const parsed = JSON.parse(payOut);
    expect(parsed.mode).toBe("sandbox-simulation");
    expect(parsed.backendSubmitted).toBe(false);
    expect(parsed.recipientCount).toBe(4);
    expect(parsed.actionTreeRoot).toMatch(/^[0-9a-f]{64}$/);
    expect(parsed.consumedResources).toHaveLength(3);
    expect(parsed.createdResources).toHaveLength(7);
    expect(parsed.changeBackCount).toBe(3);
  });
});
