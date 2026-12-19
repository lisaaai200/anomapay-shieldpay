import {
  encryptJson,
  decryptJson,
  type PayAddress,
} from "@anomaorg/anoma-app-sdk";
import { buildBigIntReviver } from "@anomaorg/anoma-app-sdk/primitives";
import {
  BSC_NETWORKS,
  isSupportedTokenSymbol,
  parseTokenAmount,
  validatePayAddress,
  type BscNetworkKey,
  type SupportedTokenSymbol,
} from "./sdk.ts";

export interface PaymentInvoice {
  pay: PayAddress;
  amount: string;
  token: SupportedTokenSymbol;
  network: BscNetworkKey;
  memo?: string;
  encryptedMemo?: string;
  recipientLabel?: string;
}

export interface DecodedInvoiceResult {
  valid: boolean;
  invoice?: PaymentInvoice;
  amountRaw?: bigint;
  error?: string;
}

export interface PrivateMemoPayload {
  note: string;
  invoiceId?: string;
  agentId?: string;
  createdAt: string;
}

export function encodeInvoiceUrl(
  invoice: PaymentInvoice,
  baseUrl = "https://shieldpay.anomapay.app/"
): string {
  const addrCheck = validatePayAddress(invoice.pay);
  if (!addrCheck.valid) {
    throw new Error(addrCheck.error ?? "Invalid AnomaPay Pay Address.");
  }
  const tokenMeta = BSC_NETWORKS[invoice.network].tokens[invoice.token];
  parseTokenAmount(invoice.amount, tokenMeta.decimals);

  const params = new URLSearchParams();
  params.set("pay", invoice.pay.trim());
  params.set("amount", invoice.amount.trim());
  params.set("token", invoice.token);
  params.set("network", invoice.network);
  if (invoice.recipientLabel?.trim()) {
    params.set("label", invoice.recipientLabel.trim());
  }
  if (invoice.memo?.trim()) {
    params.set("memo", invoice.memo.trim());
  }
  if (invoice.encryptedMemo?.trim()) {
    params.set("encMemo", invoice.encryptedMemo.trim());
  }

  const normalizedBase = baseUrl.split("?")[0];
  return normalizedBase + "?" + params.toString();
}

export function decodeInvoiceUrl(urlOrSearch: string): DecodedInvoiceResult {
  try {
    const trimmed = urlOrSearch.trim();
    if (!trimmed) {
      return { valid: false, error: "Empty invoice URL or query string." };
    }
    let queryString = trimmed;
    if (trimmed.includes("?")) {
      queryString = trimmed.slice(trimmed.indexOf("?") + 1);
    }
    const params = new URLSearchParams(queryString);
    const pay = params.get("pay")?.trim() ?? "";
    const amount = params.get("amount")?.trim() ?? "";
    const tokenRaw = (params.get("token")?.trim() ?? "USDC").toUpperCase();
    const networkRaw = (params.get("network")?.trim() ?? "bsc").toLowerCase();

    if (!pay) {
      return { valid: false, error: "Missing required pay parameter." };
    }
    const addrCheck = validatePayAddress(pay);
    if (!addrCheck.valid) {
      return { valid: false, error: addrCheck.error };
    }
    if (!isSupportedTokenSymbol(tokenRaw)) {
      return {
        valid: false,
        error: "Unsupported token \"" + tokenRaw + "\". Expected USDC, USDT, or WBNB.",
      };
    }
    const network: BscNetworkKey =
      networkRaw === "bsc-testnet" ? "bsc-testnet" : "bsc";
    if (!amount) {
      return { valid: false, error: "Missing required amount parameter." };
    }
    const tokenMeta = BSC_NETWORKS[network].tokens[tokenRaw];
    const amountRaw = parseTokenAmount(amount, tokenMeta.decimals);

    const invoice: PaymentInvoice = {
      pay,
      amount,
      token: tokenRaw,
      network,
      recipientLabel: params.get("label")?.trim() || undefined,
      memo: params.get("memo")?.trim() || undefined,
      encryptedMemo: params.get("encMemo")?.trim() || undefined,
    };

    return { valid: true, invoice, amountRaw };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Failed to parse invoice URL.",
    };
  }
}

export async function encryptPrivateMemo(
  storageKey: Uint8Array<ArrayBuffer>,
  payload: PrivateMemoPayload
): Promise<string> {
  return encryptJson(storageKey, payload);
}

export async function decryptPrivateMemo(
  storageKey: Uint8Array<ArrayBuffer>,
  encryptedHex: string
): Promise<PrivateMemoPayload> {
  return decryptJson<PrivateMemoPayload>(
    storageKey,
    encryptedHex,
    buildBigIntReviver([])
  );
}

export function buildAgentCliCommand(invoice: PaymentInvoice): string {
  const parts = [
    "npm run cli -- invoice",
    "--pay \"" + invoice.pay + "\"",
    "--amount " + invoice.amount,
    "--token " + invoice.token,
    "--network " + invoice.network,
  ];
  if (invoice.memo) {
    parts.push("--memo \"" + invoice.memo.replace(/"/g, "\\\"") + "\"");
  }
  return parts.join(" ");
}
