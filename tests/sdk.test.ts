import { describe, expect, it } from "vitest";
import {
  BSC_NETWORKS,
  PAY_ADDRESS_BYTE_LENGTH,
  decodePayAddress,
  deriveKeyringFromSeedHex,
  encodePayAddress,
  ensureSdk,
  exportKeyringJson,
  formatTokenAmountExact,
  generateKeyring,
  importKeyringJson,
  isValidPayAddress,
  parseTokenAmount,
  summarizeKeyring,
  validatePayAddress,
} from "../src/core/sdk.ts";

describe("AnomaPay SDK WASM Core & Keyring", () => {
  it("initializes WASM ARM bindings idempotently", async () => {
    await expect(ensureSdk()).resolves.toBeUndefined();
    await expect(ensureSdk()).resolves.toBeUndefined();
  });

  it("generates a random keyring with a valid 135-byte Pay Address and 4 public keys", async () => {
    const keyring = await generateKeyring();
    const summary = summarizeKeyring(keyring);

    expect(summary.payAddressByteLength).toBe(PAY_ADDRESS_BYTE_LENGTH);
    expect(isValidPayAddress(summary.payAddress)).toBe(true);
    expect(summary.publicKeys.authorityPublicKey).toMatch(/^0x[0-9a-f]{66}$/);
    expect(summary.publicKeys.discoveryPublicKey).toMatch(/^0x[0-9a-f]{66}$/);
    expect(summary.publicKeys.encryptionPublicKey).toMatch(/^0x[0-9a-f]{66}$/);
    expect(summary.publicKeys.nullifierKeyCommitment).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("derives deterministic keyrings from IKM hex seed and salt", async () => {
    const seed = "0xdeadbeefcafebabe0123456789abcdef0123456789abcdef0123456789abcdef";
    const kr1 = await deriveKeyringFromSeedHex(seed, "salt-a");
    const kr2 = await deriveKeyringFromSeedHex(seed, "salt-a");
    const kr3 = await deriveKeyringFromSeedHex(seed, "salt-b");

    expect(summarizeKeyring(kr1).payAddress).toBe(summarizeKeyring(kr2).payAddress);
    expect(summarizeKeyring(kr1).payAddress).not.toBe(summarizeKeyring(kr3).payAddress);
  });

  it("round-trips UserKeyring through JSON serialization", async () => {
    const original = await generateKeyring();
    const json = exportKeyringJson(original);
    const restored = await importKeyringJson(json);

    expect(summarizeKeyring(restored)).toEqual(summarizeKeyring(original));
  });

  it("validates Pay Addresses and rejects corrupted, truncated, or malformed strings", async () => {
    const kr = await generateKeyring();
    const validAddr = summarizeKeyring(kr).payAddress;

    const decoded = decodePayAddress(validAddr);
    expect(encodePayAddress(decoded)).toBe(validAddr);

    const validRes = validatePayAddress(validAddr);
    expect(validRes.valid).toBe(true);
    expect(validRes.canonicalPayAddress).toBe(validAddr);

    // Corrupted checksum (flip last char)
    const flippedLast =
      validAddr.slice(0, -1) + (validAddr.endsWith("A") ? "B" : "A");
    expect(validatePayAddress(flippedLast).valid).toBe(false);

    // Truncated
    expect(validatePayAddress(validAddr.slice(0, 60)).valid).toBe(false);

    // Wrong length / garbage / empty
    expect(validatePayAddress(validAddr + "XYZ").valid).toBe(false);
    expect(validatePayAddress("not-a-valid-pay-address").valid).toBe(false);
    expect(validatePayAddress("").valid).toBe(false);
  });

  it("exposes accurate BSC Mainnet (56) and Testnet (97) token metadata & exact bigint math", () => {
    expect(BSC_NETWORKS.bsc.chainId).toBe(56);
    expect(BSC_NETWORKS["bsc-testnet"].chainId).toBe(97);
    expect(BSC_NETWORKS.bsc.tokens.USDC.decimals).toBe(18);
    expect(BSC_NETWORKS.bsc.tokens.USDT.decimals).toBe(18);
    expect(BSC_NETWORKS.bsc.tokens.WBNB.decimals).toBe(18);

    const raw = parseTokenAmount("4200.125", 18);
    expect(raw).toBe(4200125000000000000000n);
    expect(formatTokenAmountExact(raw, 18)).toBe("4200.125");
    expect(() => parseTokenAmount("-5", 18)).toThrow();
    expect(() => parseTokenAmount("0", 18)).toThrow();
  });
});
