import {
  initSdk,
  createUserKeyring,
  createUserKeyringFromIkm,
  getPayAddressFromKeyring,
  getUserPublicKeysFromKeyring,
  encodePayAddress,
  decodePayAddress,
  isValidPayAddress,
  toUserKeyringJson,
  fromUserKeyringJson,
  PAY_ADDRESS_BYTE_LENGTH,
  type PayAddress,
  type SupportedChainConfig,
  type TokenRegistry,
  type UserKeyring,
  type UserKeyringJson,
  type UserPublicKeys,
} from "@anomaorg/anoma-app-sdk";
import {
  fromHex,
  normalizeHex,
  toHex,
} from "@anomaorg/anoma-app-sdk/primitives";
import type { Address, Hex } from "viem";

export type BscNetworkKey = "bsc" | "bsc-testnet";
export type SupportedTokenSymbol = "USDC" | "USDT" | "WBNB";

export interface BscNetworkMeta {
  key: BscNetworkKey;
  chainId: number;
  name: string;
  testnet: boolean;
  explorerUrl: string;
  explorerName: string;
  protocolAdapterAddress: Address;
  forwarderAddress: Address;
  genericCallForwarderAddress: Address;
  sandboxTransferLogicVerifyingKey: string;
  sandboxGenericCallLogicVerifyingKey: string;
  tokens: Record<SupportedTokenSymbol, TokenRegistry>;
}

/**
 * Canonical BNB Smart Chain Mainnet (chainId 56) and Testnet (chainId 97) token metadata.
 * Note: Binance-Peg USDC and USDT on BSC Mainnet use 18 decimals.
 */
export const BSC_NETWORKS: Record<BscNetworkKey, BscNetworkMeta> = {
  bsc: {
    key: "bsc",
    chainId: 56,
    name: "BNB Smart Chain Mainnet",
    testnet: false,
    explorerUrl: "https://bscscan.com",
    explorerName: "BscScan",
    protocolAdapterAddress: "0x1111111111111111111111111111111111110056",
    forwarderAddress: "0x2222222222222222222222222222222222220056",
    genericCallForwarderAddress: "0x3333333333333333333333333333333333330056",
    sandboxTransferLogicVerifyingKey:
      "a0a1a2a3a4a5a6a7a8a9aaabacadaeafb0b1b2b3b4b5b6b7b8b9babbbcbdbebf",
    sandboxGenericCallLogicVerifyingKey:
      "c0c1c2c3c4c5c6c7c8c9cacbcccdcecfd0d1d2d3d4d5d6d7d8d9dadbdcdddedf",
    tokens: {
      USDC: {
        address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d",
        decimals: 18,
        name: "Binance-Peg USD Coin",
        symbol: "USDC",
        network: "bsc",
        feeEnabled: true,
      },
      USDT: {
        address: "0x55d398326f99059fF775485246999027B3197955",
        decimals: 18,
        name: "Binance-Peg BSC-USD (USDT)",
        symbol: "USDT",
        network: "bsc",
        feeEnabled: true,
      },
      WBNB: {
        address: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
        decimals: 18,
        name: "Wrapped BNB",
        symbol: "WBNB",
        network: "bsc",
        feeEnabled: true,
      },
    },
  },
  "bsc-testnet": {
    key: "bsc-testnet",
    chainId: 97,
    name: "BNB Smart Chain Testnet",
    testnet: true,
    explorerUrl: "https://testnet.bscscan.com",
    explorerName: "BscScan Testnet",
    protocolAdapterAddress: "0x1111111111111111111111111111111111110097",
    forwarderAddress: "0x2222222222222222222222222222222222220097",
    genericCallForwarderAddress: "0x3333333333333333333333333333333333330097",
    sandboxTransferLogicVerifyingKey:
      "a0a1a2a3a4a5a6a7a8a9aaabacadaeafb0b1b2b3b4b5b6b7b8b9babbbcbdbebf",
    sandboxGenericCallLogicVerifyingKey:
      "c0c1c2c3c4c5c6c7c8c9cacbcccdcecfd0d1d2d3d4d5d6d7d8d9dadbdcdddedf",
    tokens: {
      USDC: {
        address: "0x64544969ed7EBf5f083679233325356EbE738930",
        decimals: 18,
        name: "Testnet USD Coin",
        symbol: "USDC",
        network: "bsc-testnet",
        feeEnabled: true,
      },
      USDT: {
        address: "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd",
        decimals: 18,
        name: "Testnet Tether USD",
        symbol: "USDT",
        network: "bsc-testnet",
        feeEnabled: true,
      },
      WBNB: {
        address: "0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd",
        decimals: 18,
        name: "Wrapped BNB Testnet",
        symbol: "WBNB",
        network: "bsc-testnet",
        feeEnabled: true,
      },
    },
  },
};

export const SUPPORTED_TOKEN_SYMBOLS: readonly SupportedTokenSymbol[] = [
  "USDC",
  "USDT",
  "WBNB",
] as const;

export function isSupportedTokenSymbol(value: string): value is SupportedTokenSymbol {
  return value === "USDC" || value === "USDT" || value === "WBNB";
}

export function getBscToken(
  network: BscNetworkKey,
  symbol: SupportedTokenSymbol
): TokenRegistry {
  return BSC_NETWORKS[network].tokens[symbol];
}

export function buildSandboxChainConfig(
  network: BscNetworkKey,
  feePublicKeys: UserPublicKeys
): SupportedChainConfig {
  const meta = BSC_NETWORKS[network];
  return {
    chainId: meta.chainId,
    enabled: true,
    testnet: meta.testnet,
    protocolAdapterAddress: meta.protocolAdapterAddress,
    transferLogicVerifyingKey: meta.sandboxTransferLogicVerifyingKey,
    forwarderAddress: meta.forwarderAddress,
    percentageFee: 0,
    baseFee: 0,
    resourceFee: 0,
    genericCallForwarderAddress: meta.genericCallForwarderAddress,
    genericCallLogicVerifyingKey: meta.sandboxGenericCallLogicVerifyingKey,
    network: meta.key,
    networkName: meta.name,
    tokens: Object.values(meta.tokens),
    feePublicKeys,
    explorerUrl: meta.explorerUrl,
    explorerName: meta.explorerName,
  };
}

async function installNodeFileFetchShim(): Promise<void> {
  const isNode =
    typeof window === "undefined" &&
    typeof process !== "undefined" &&
    Boolean(process.versions?.node);
  if (!isNode) return;

  const g = globalThis as typeof globalThis & { __shieldpayFileFetchInstalled?: boolean };
  if (g.__shieldpayFileFetchInstalled) return;
  g.__shieldpayFileFetchInstalled = true;

  const originalFetch = globalThis.fetch.bind(globalThis);
  const fsModName = "node:" + "fs/promises";
  const urlModName = "node:" + "url";
  const [{ readFile }, { fileURLToPath }] = await Promise.all([
    import(/* @vite-ignore */ fsModName),
    import(/* @vite-ignore */ urlModName),
  ]);

  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (rawUrl.startsWith("file://")) {
      const filePath = fileURLToPath(rawUrl);
      const data = await readFile(filePath);
      const contentType = filePath.endsWith(".wasm")
        ? "application/wasm"
        : "application/octet-stream";
      return new Response(data, { status: 200, headers: { "content-type": contentType } });
    }
    return originalFetch(input, init);
  };
}

let sdkInitPromise: Promise<void> | null = null;

/**
 * Singleton initializer for the AnomaPay Rust/WASM ARM bindings.
 * Safe to call multiple times; the underlying WASM module loads only once.
 */
export function ensureSdk(): Promise<void> {
  if (!sdkInitPromise) {
    sdkInitPromise = (async () => {
      await installNodeFileFetchShim();
      await initSdk();
    })().catch((err) => {
      sdkInitPromise = null;
      throw err;
    });
  }
  return sdkInitPromise;
}

export interface PublicKeysHex {
  authorityPublicKey: Hex;
  discoveryPublicKey: Hex;
  encryptionPublicKey: Hex;
  nullifierKeyCommitment: Hex;
}

export interface KeyringSummary {
  payAddress: PayAddress;
  publicKeys: PublicKeysHex;
  payAddressByteLength: number;
}

export async function generateKeyring(
  seed?: Uint8Array<ArrayBuffer>
): Promise<UserKeyring> {
  await ensureSdk();
  return createUserKeyring(seed);
}

/**
 * Deterministically derives a UserKeyring from hex-encoded input key material (IKM)
 * using the SDK HKDF/PRF derivation (createUserKeyringFromIkm).
 */
export async function deriveKeyringFromSeedHex(
  seedHex: string,
  salt = "anomapay-shieldpay-bsc-v1"
): Promise<UserKeyring> {
  await ensureSdk();
  const normalized = normalizeHex(seedHex.trim());
  if (!normalized || normalized.length % 2 !== 0 || !/^[0-9a-f]+$/.test(normalized)) {
    throw new Error("Seed must be a valid non-empty even-length hexadecimal string.");
  }
  if (normalized.length < 16) {
    throw new Error("Seed hex must be at least 8 bytes (16 hex characters) long.");
  }
  const ikm = fromHex(("0x" + normalized) as Hex);
  return createUserKeyringFromIkm(ikm, salt);
}

export function getPublicKeysHex(publicKeys: UserPublicKeys): PublicKeysHex {
  return {
    authorityPublicKey: toHex(publicKeys.authorityPublicKey),
    discoveryPublicKey: toHex(publicKeys.discoveryPublicKey),
    encryptionPublicKey: toHex(publicKeys.encryptionPublicKey),
    nullifierKeyCommitment: toHex(publicKeys.nullifierKeyCommitment),
  };
}

export function summarizeKeyring(keyring: UserKeyring): KeyringSummary {
  const pubKeys = getUserPublicKeysFromKeyring(keyring);
  return {
    payAddress: getPayAddressFromKeyring(keyring),
    publicKeys: getPublicKeysHex(pubKeys),
    payAddressByteLength: PAY_ADDRESS_BYTE_LENGTH,
  };
}

export function exportKeyringJson(keyring: UserKeyring): UserKeyringJson {
  return toUserKeyringJson(keyring);
}

export async function importKeyringJson(json: UserKeyringJson): Promise<UserKeyring> {
  await ensureSdk();
  return fromUserKeyringJson(json);
}

export interface PayAddressValidationResult {
  valid: boolean;
  payAddress: string;
  canonicalPayAddress?: PayAddress;
  publicKeys?: UserPublicKeys;
  hexKeys?: PublicKeysHex;
  error?: string;
}

/**
 * Cryptographically validates an AnomaPay 135-byte Base64URL Pay Address
 * (33B authority + 33B discovery + 33B encryption + 32B nullifier commitment + 4B CRC32).
 */
export function validatePayAddress(rawAddress: string): PayAddressValidationResult {
  const trimmed = rawAddress.trim();
  if (!trimmed) {
    return { valid: false, payAddress: trimmed, error: "Pay Address is empty." };
  }
  if (!isValidPayAddress(trimmed)) {
    return {
      valid: false,
      payAddress: trimmed,
      error: "Invalid AnomaPay Pay Address (failed Base64URL length or CRC32 checksum).",
    };
  }
  try {
    const publicKeys = decodePayAddress(trimmed);
    const canonicalPayAddress = encodePayAddress(publicKeys);
    return {
      valid: true,
      payAddress: trimmed,
      canonicalPayAddress,
      publicKeys,
      hexKeys: getPublicKeysHex(publicKeys),
    };
  } catch (err) {
    return {
      valid: false,
      payAddress: trimmed,
      error: err instanceof Error ? err.message : "Failed to decode Pay Address.",
    };
  }
}

/**
 * Parses a positive decimal token string into its exact smallest-unit bigint without floats.
 */
export function parseTokenAmount(decimalStr: string, decimals: number): bigint {
  const cleaned = decimalStr.trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    throw new Error("Invalid token amount \"" + decimalStr + "\". Use a positive decimal number.");
  }
  const [wholePart, fracPart = ""] = cleaned.split(".");
  if (fracPart.length > decimals) {
    throw new Error(
      "Amount \"" + decimalStr + "\" exceeds token precision (" + decimals + " decimals)."
    );
  }
  const paddedFrac = fracPart.padEnd(decimals, "0");
  const raw = BigInt(wholePart + paddedFrac);
  if (raw <= 0n) {
    throw new Error("Amount \"" + decimalStr + "\" must be greater than zero.");
  }
  return raw;
}

/**
 * Formats a smallest-unit bigint back to a clean decimal string.
 */
export function formatTokenAmountExact(
  raw: bigint,
  decimals: number,
  maxDisplayDecimals = 6
): string {
  const isNeg = raw < 0n;
  const abs = isNeg ? -raw : raw;
  const str = abs.toString().padStart(decimals + 1, "0");
  const whole = str.slice(0, str.length - decimals);
  const frac = str.slice(str.length - decimals);
  const trimmedFrac = frac.slice(0, maxDisplayDecimals).replace(/0+$/, "");
  const sign = isNeg ? "-" : "";
  return trimmedFrac ? sign + whole + "." + trimmedFrac : sign + whole;
}

export function shortenHex(hex: string, head = 10, tail = 8): string {
  if (hex.length <= head + tail + 3) return hex;
  return hex.slice(0, head) + "..." + hex.slice(-tail);
}

export {
  encodePayAddress,
  decodePayAddress,
  isValidPayAddress,
  getPayAddressFromKeyring,
  getUserPublicKeysFromKeyring,
  PAY_ADDRESS_BYTE_LENGTH,
  type PayAddress,
  type SupportedChainConfig,
  type TokenRegistry,
  type UserKeyring,
  type UserKeyringJson,
  type UserPublicKeys,
};
