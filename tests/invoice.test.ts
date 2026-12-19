import { describe, expect, it } from "vitest";
import {
  buildAgentCliCommand,
  decodeInvoiceUrl,
  decryptPrivateMemo,
  encodeInvoiceUrl,
  encryptPrivateMemo,
} from "../src/core/invoice.ts";
import { generateKeyring, summarizeKeyring } from "../src/core/sdk.ts";

describe("Private Payment Request / AI Agent Invoice URLs & Encrypted Memos", () => {
  it("encodes and decodes a payment invoice URL with cryptographic Pay Address validation", async () => {
    const keyring = await generateKeyring();
    const pay = summarizeKeyring(keyring).payAddress;

    const url = encodeInvoiceUrl(
      {
        pay,
        amount: "325.5",
        token: "USDC",
        network: "bsc",
        recipientLabel: "Agent-Ops-07",
        memo: "Milestone #3",
      },
      "https://shieldpay.anomapay.app/"
    );

    expect(url).toContain("?pay=");
    expect(url).toContain("amount=325.5");
    expect(url).toContain("token=USDC");

    const decoded = decodeInvoiceUrl(url);
    expect(decoded.valid).toBe(true);
    expect(decoded.invoice?.pay).toBe(pay);
    expect(decoded.invoice?.amount).toBe("325.5");
    expect(decoded.invoice?.token).toBe("USDC");
    expect(decoded.invoice?.network).toBe("bsc");
    expect(decoded.invoice?.memo).toBe("Milestone #3");
    expect(decoded.amountRaw).toBe(325500000000000000000n);

    const cliCmd = buildAgentCliCommand(decoded.invoice!);
    expect(cliCmd).toContain("npm run cli -- invoice");
    expect(cliCmd).toContain("--amount 325.5");
  });

  it("rejects invoice URLs with invalid Pay Addresses or unsupported tokens", () => {
    expect(
      decodeInvoiceUrl("?pay=invalid123&amount=10&token=USDC").valid
    ).toBe(false);
    expect(
      decodeInvoiceUrl("?pay=invalid123&amount=10&token=DOGE").valid
    ).toBe(false);
  });

  it("encrypts and decrypts private invoice memos using SDK AES-GCM encryptJson/decryptJson", async () => {
    const keyring = await generateKeyring();
    const otherKeyring = await generateKeyring();

    const originalMemo = {
      note: "Confidential security review bonus",
      invoiceId: "INV-2026-089",
      agentId: "Agent-Ops-07",
      createdAt: "2026-12-18T12:00:00.000Z",
    };

    const encryptedHex = await encryptPrivateMemo(keyring.storageKey, originalMemo);
    expect(encryptedHex).toMatch(/^0x[0-9a-f]+$/);
    expect(encryptedHex).not.toContain("Confidential");

    const decrypted = await decryptPrivateMemo(keyring.storageKey, encryptedHex);
    expect(decrypted).toEqual(originalMemo);

    // Wrong key must fail AES-GCM authentication
    await expect(
      decryptPrivateMemo(otherKeyring.storageKey, encryptedHex)
    ).rejects.toThrow();
  });
});
