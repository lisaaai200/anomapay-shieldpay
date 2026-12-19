import { useEffect, useState } from "react";
import { Bot, Check, Copy, Link2, Lock, Unlock } from "lucide-react";
import {
  buildAgentCliCommand,
  decodeInvoiceUrl,
  decryptPrivateMemo,
  encodeInvoiceUrl,
  encryptPrivateMemo,
  type DecodedInvoiceResult,
  type PrivateMemoPayload,
} from "../core/invoice.ts";
import {
  SUPPORTED_TOKEN_SYMBOLS,
  shortenHex,
  summarizeKeyring,
  type BscNetworkKey,
  type SupportedTokenSymbol,
  type UserKeyring,
} from "../core/sdk.ts";

interface InvoiceTabProps {
  keyring: UserKeyring | null;
  initialSearch?: string;
}

export function InvoiceTab({ keyring, initialSearch = "" }: InvoiceTabProps) {
  const [pay, setPay] = useState("");
  const [amount, setAmount] = useState("250");
  const [token, setToken] = useState<SupportedTokenSymbol>("USDC");
  const [network, setNetwork] = useState<BscNetworkKey>("bsc");
  const [label, setLabel] = useState("Agent-Ops-07");
  const [memo, setMemo] = useState("BNB Chain Indexing & QA Task #42");
  const [encryptMemoEnabled, setEncryptMemoEnabled] = useState(false);

  const [generatedUrl, setGeneratedUrl] = useState("");
  const [cliCommand, setCliCommand] = useState("");
  const [genError, setGenError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCli, setCopiedCli] = useState(false);

  const [decodeInput, setDecodeInput] = useState(initialSearch);
  const [decoded, setDecoded] = useState<DecodedInvoiceResult | null>(null);
  const [decryptedMemo, setDecryptedMemo] = useState<PrivateMemoPayload | null>(null);
  const [decryptErr, setDecryptErr] = useState<string | null>(null);

  useEffect(() => {
    if (keyring && !pay) {
      setPay(summarizeKeyring(keyring).payAddress);
    }
  }, [keyring, pay]);

  useEffect(() => {
    if (decodeInput.trim()) {
      setDecoded(decodeInvoiceUrl(decodeInput));
      setDecryptedMemo(null);
      setDecryptErr(null);
    } else {
      setDecoded(null);
    }
  }, [decodeInput]);

  async function handleGenerate() {
    setGenError(null);
    try {
      let encryptedMemo: string | undefined;
      if (encryptMemoEnabled) {
        if (!keyring) {
          throw new Error("Active vault keyring required to encrypt memo.");
        }
        encryptedMemo = await encryptPrivateMemo(keyring.storageKey, {
          note: memo || "Private payment request",
          agentId: label || undefined,
          createdAt: new Date().toISOString(),
        });
      }
      const invoice = {
        pay,
        amount,
        token,
        network,
        recipientLabel: label || undefined,
        memo: encryptMemoEnabled ? undefined : memo || undefined,
        encryptedMemo,
      };
      const originBase =
        typeof window !== "undefined"
          ? window.location.origin + window.location.pathname
          : "https://shieldpay.anomapay.app/";
      const url = encodeInvoiceUrl(invoice, originBase);
      setGeneratedUrl(url);
      setCliCommand(buildAgentCliCommand(invoice));
      setDecodeInput(url);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleDecryptMemo() {
    if (!keyring || !decoded?.invoice?.encryptedMemo) return;
    setDecryptErr(null);
    try {
      const payload = await decryptPrivateMemo(
        keyring.storageKey,
        decoded.invoice.encryptedMemo
      );
      setDecryptedMemo(payload);
    } catch (err) {
      setDecryptErr(
        err instanceof Error
          ? "Decryption failed (wrong storage key or corrupted ciphertext): " + err.message
          : "Decryption failed."
      );
    }
  }

  return (
    <div className="grid-2">
      <div className="card">
        <h2>
          <Bot size={18} color="#f0b90b" />
          Create AI Agent / Private Invoice Link
        </h2>
        <p className="subtitle">
          Encode a shielded payment request URL for human contractors or autonomous AI agents.
          Optionally AES-GCM encrypt the memo with your vault storage key.
        </p>

        {genError && <div className="alert-error">{genError}</div>}

        <div style={{ marginBottom: 10 }}>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
            <label className="field-label" style={{ margin: 0 }}>
              Recipient AnomaPay Pay Address
            </label>
            {keyring && (
              <button
                className="btn btn-sm"
                onClick={() => setPay(summarizeKeyring(keyring).payAddress)}
              >
                Use Active Vault
              </button>
            )}
          </div>
          <input
            type="text"
            className="mono"
            value={pay}
            onChange={(e) => setPay(e.target.value)}
            placeholder="135-byte AnomaPay Pay Address"
          />
        </div>

        <div className="grid-3" style={{ marginBottom: 10 }}>
          <div>
            <label className="field-label">Amount</label>
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label">Token</label>
            <select
              value={token}
              onChange={(e) => setToken(e.target.value as SupportedTokenSymbol)}
            >
              {SUPPORTED_TOKEN_SYMBOLS.map((sym) => (
                <option key={sym} value={sym}>
                  {sym}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Network</label>
            <select
              value={network}
              onChange={(e) => setNetwork(e.target.value as BscNetworkKey)}
            >
              <option value="bsc">BSC Mainnet (56)</option>
              <option value="bsc-testnet">BSC Testnet (97)</option>
            </select>
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: 10 }}>
          <div>
            <label className="field-label">Recipient / Agent Label</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label">Memo</label>
            <input
              type="text"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
            />
          </div>
        </div>

        <label
          className="row"
          style={{ marginBottom: 14, fontSize: "0.84rem", cursor: "pointer" }}
        >
          <input
            type="checkbox"
            checked={encryptMemoEnabled}
            onChange={(e) => setEncryptMemoEnabled(e.target.checked)}
          />
          <Lock size={14} color="#10b981" />
          Encrypt memo with SDK AES-GCM (<code>encryptJson</code>)
        </label>

        <button className="btn btn-primary" onClick={handleGenerate}>
          <Link2 size={15} />
          Generate Private Invoice Link
        </button>

        {generatedUrl && (
          <div style={{ marginTop: 16 }}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
              <label className="field-label" style={{ margin: 0 }}>
                Shareable Payment Request URL
              </label>
              <button
                className="btn btn-sm"
                onClick={() => {
                  void navigator.clipboard.writeText(generatedUrl);
                  setCopiedUrl(true);
                  setTimeout(() => setCopiedUrl(false), 1600);
                }}
              >
                {copiedUrl ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                {copiedUrl ? "Copied" : "Copy URL"}
              </button>
            </div>
            <div className="mono-box" style={{ marginBottom: 12 }}>
              {generatedUrl}
            </div>

            <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
              <label className="field-label" style={{ margin: 0 }}>
                Autonomous AI Agent CLI Command
              </label>
              <button
                className="btn btn-sm"
                onClick={() => {
                  void navigator.clipboard.writeText(cliCommand);
                  setCopiedCli(true);
                  setTimeout(() => setCopiedCli(false), 1600);
                }}
              >
                {copiedCli ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                {copiedCli ? "Copied" : "Copy CLI"}
              </button>
            </div>
            <div className="mono-box">{cliCommand}</div>
          </div>
        )}
      </div>

      <div className="card">
        <h2>
          <Link2 size={18} color="#10b981" />
          Decode &amp; Verify Invoice Link
        </h2>
        <p className="subtitle">
          Auto-reads <code>window.location.search</code> if opened with <code>?pay=...</code>, or
          paste any ShieldPay payment request URL below.
        </p>

        <label className="field-label">Invoice URL or Query String</label>
        <textarea
          className="mono"
          rows={4}
          value={decodeInput}
          onChange={(e) => setDecodeInput(e.target.value)}
          placeholder="https://.../?pay=...&amount=250&token=USDC&network=bsc"
        />

        {decoded && (
          <div style={{ marginTop: 14 }}>
            {decoded.valid && decoded.invoice ? (
              <>
                <div className="alert-success">
                  Cryptographically Valid AnomaPay Payment Request
                </div>
                <div className="grid-2" style={{ marginBottom: 12 }}>
                  <div className="kv-card">
                    <div className="kv-label">Amount &amp; Token</div>
                    <div className="stat-value">
                      {decoded.invoice.amount} {decoded.invoice.token}
                    </div>
                  </div>
                  <div className="kv-card">
                    <div className="kv-label">Network</div>
                    <div className="kv-value">
                      {decoded.invoice.network === "bsc"
                        ? "BNB Smart Chain Mainnet (56)"
                        : "BNB Smart Chain Testnet (97)"}
                    </div>
                  </div>
                </div>
                <div className="kv-card" style={{ marginBottom: 10 }}>
                  <div className="kv-label">Verified Pay Address</div>
                  <div className="kv-value">{shortenHex(decoded.invoice.pay, 28, 20)}</div>
                </div>
                {decoded.invoice.recipientLabel && (
                  <div className="kv-card" style={{ marginBottom: 10 }}>
                    <div className="kv-label">Recipient / Agent</div>
                    <div className="kv-value">{decoded.invoice.recipientLabel}</div>
                  </div>
                )}
                {decoded.invoice.memo && (
                  <div className="kv-card" style={{ marginBottom: 10 }}>
                    <div className="kv-label">Plaintext Memo</div>
                    <div className="kv-value">{decoded.invoice.memo}</div>
                  </div>
                )}
                {decoded.invoice.encryptedMemo && (
                  <div className="kv-card">
                    <div className="kv-label">AES-GCM Encrypted Memo</div>
                    <div className="kv-value" style={{ marginBottom: 8 }}>
                      {shortenHex(decoded.invoice.encryptedMemo, 30, 16)}
                    </div>
                    <button
                      className="btn btn-sm btn-emerald"
                      onClick={handleDecryptMemo}
                      disabled={!keyring}
                    >
                      <Unlock size={13} />
                      Decrypt with Active Vault Key
                    </button>
                    {decryptErr && (
                      <div className="alert-error" style={{ marginTop: 8 }}>
                        {decryptErr}
                      </div>
                    )}
                    {decryptedMemo && (
                      <div className="alert-success" style={{ marginTop: 8 }}>
                        Decrypted Note: <strong>{decryptedMemo.note}</strong>{" "}
                        {decryptedMemo.agentId ? `(${decryptedMemo.agentId})` : ""}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="alert-error">{decoded.error}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
