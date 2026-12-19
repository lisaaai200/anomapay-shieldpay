import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { encryptJson, decryptJson } from "@anomaorg/anoma-app-sdk";
import { buildBigIntReviver } from "@anomaorg/anoma-app-sdk/primitives";
import {
  deriveKeyringFromSeedHex,
  exportKeyringJson,
  generateKeyring,
  importKeyringJson,
  summarizeKeyring,
  validatePayAddress,
  type UserKeyring,
  type UserKeyringJson,
} from "../core/sdk.ts";

interface VaultTabProps {
  keyring: UserKeyring | null;
  onKeyringChange: (kr: UserKeyring) => void;
}

export function VaultTab({ keyring, onKeyringChange }: VaultTabProps) {
  const [seedHex, setSeedHex] = useState(
    "0x536869656c645061792d424e422d54726561737572792d32303236"
  );
  const [salt, setSalt] = useState("anomapay-shieldpay-bsc-v1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [importText, setImportText] = useState("");
  const [encryptedBackup, setEncryptedBackup] = useState<string | null>(null);
  const [decryptVerified, setDecryptVerified] = useState<string | null>(null);
  const [checkAddr, setCheckAddr] = useState("");

  const summary = keyring ? summarizeKeyring(keyring) : null;
  const addrValidation = checkAddr.trim() ? validatePayAddress(checkAddr) : null;

  async function handleGenerateRandom() {
    setBusy(true);
    setError(null);
    setEncryptedBackup(null);
    setDecryptVerified(null);
    try {
      const kr = await generateKeyring();
      onKeyringChange(kr);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeriveSeed() {
    setBusy(true);
    setError(null);
    setEncryptedBackup(null);
    setDecryptVerified(null);
    try {
      const kr = await deriveKeyringFromSeedHex(seedHex, salt);
      onKeyringChange(kr);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleImportJson() {
    setBusy(true);
    setError(null);
    try {
      const parsed = JSON.parse(importText) as UserKeyringJson;
      const kr = await importKeyringJson(parsed);
      onKeyringChange(kr);
      setImportText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid keyring JSON.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTestEncryptedBackup() {
    if (!keyring) return;
    setError(null);
    try {
      const json = exportKeyringJson(keyring);
      const cipherHex = await encryptJson(keyring.storageKey, json);
      setEncryptedBackup(cipherHex);
      const roundTrip = await decryptJson<UserKeyringJson>(
        keyring.storageKey,
        cipherHex,
        buildBigIntReviver([])
      );
      const restored = await importKeyringJson(roundTrip);
      const restoredAddr = summarizeKeyring(restored).payAddress;
      setDecryptVerified(
        restoredAddr === summarizeKeyring(keyring).payAddress
          ? "AES-GCM encryptJson -> decryptJson verified: Pay Address matches 100%."
          : "Mismatch after decrypt!"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  function copyPayAddress() {
    if (!summary) return;
    void navigator.clipboard.writeText(summary.payAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div>
      {error && <div className="alert-error">{error}</div>}

      <div className="card">
        <h2>
          <KeyRound size={18} color="#f0b90b" />
          AnomaPay WASM Shielded Vault &amp; Pay Address
        </h2>
        <p className="subtitle">
          Generate a real 4-key AnomaPay keyring in WebAssembly (Authority, Discovery, Encryption,
          and Nullifier Commitment) encoded into a 135-byte CRC32-checked Pay Address.
        </p>

        <div className="row" style={{ marginBottom: 16 }}>
          <button
            className="btn btn-primary"
            onClick={handleGenerateRandom}
            disabled={busy}
          >
            <RefreshCw size={15} />
            Generate Random WASM Keyring
          </button>
          <button
            className="btn"
            onClick={handleDeriveSeed}
            disabled={busy}
          >
            <ShieldCheck size={15} />
            Derive Deterministic Keyring from Seed
          </button>
        </div>

        <div className="grid-2" style={{ marginBottom: 16 }}>
          <div>
            <label className="field-label">Deterministic Seed (Hex IKM)</label>
            <input
              type="text"
              className="mono"
              value={seedHex}
              onChange={(e) => setSeedHex(e.target.value)}
              placeholder="0x..."
            />
          </div>
          <div>
            <label className="field-label">Domain Separation Salt</label>
            <input
              type="text"
              className="mono"
              value={salt}
              onChange={(e) => setSalt(e.target.value)}
            />
          </div>
        </div>

        {summary && (
          <>
            <div style={{ marginBottom: 14 }}>
              <div
                className="row"
                style={{ justifyContent: "space-between", marginBottom: 6 }}
              >
                <span className="field-label" style={{ margin: 0 }}>
                  Active AnomaPay Pay Address ({summary.payAddressByteLength} bytes, CRC32 verified)
                </span>
                <button className="btn btn-sm" onClick={copyPayAddress}>
                  {copied ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                  {copied ? "Copied" : "Copy Pay Address"}
                </button>
              </div>
              <div className="mono-box" style={{ color: "#f0b90b" }}>
                {summary.payAddress}
              </div>
            </div>

            <div className="grid-2">
              <div className="kv-card">
                <div className="kv-label">Authority Public Key (33B secp256k1)</div>
                <div className="kv-value">{summary.publicKeys.authorityPublicKey}</div>
              </div>
              <div className="kv-card">
                <div className="kv-label">Discovery Public Key (33B secp256k1)</div>
                <div className="kv-value">{summary.publicKeys.discoveryPublicKey}</div>
              </div>
              <div className="kv-card">
                <div className="kv-label">Encryption Public Key (33B secp256k1)</div>
                <div className="kv-value">{summary.publicKeys.encryptionPublicKey}</div>
              </div>
              <div className="kv-card">
                <div className="kv-label">Nullifier Key Commitment (32B)</div>
                <div className="kv-value">{summary.publicKeys.nullifierKeyCommitment}</div>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>
            <Download size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Backup &amp; Restore Keyring (JSON / AES-GCM)
          </h3>
          <p className="subtitle">
            Export keyring JSON (never share private keys publicly) or test SDK AES-GCM encrypted
            backup via <code>encryptJson</code> / <code>decryptJson</code>.
          </p>
          <div className="row" style={{ marginBottom: 12 }}>
            <button
              className="btn btn-sm"
              onClick={() => setShowExport((v) => !v)}
              disabled={!keyring}
            >
              {showExport ? "Hide Private JSON" : "Show Keyring JSON"}
            </button>
            <button
              className="btn btn-sm btn-emerald"
              onClick={handleTestEncryptedBackup}
              disabled={!keyring}
            >
              <Lock size={13} />
              Test AES-GCM Encrypted Backup
            </button>
          </div>

          {showExport && keyring && (
            <div style={{ marginBottom: 12 }}>
              <div className="alert-error" style={{ marginBottom: 8 }}>
                Warning: This JSON contains private keys. Keep it offline and never commit it.
              </div>
              <pre className="json-pre">
                {JSON.stringify(exportKeyringJson(keyring), null, 2)}
              </pre>
            </div>
          )}

          {encryptedBackup && (
            <div style={{ marginBottom: 12 }}>
              {decryptVerified && <div className="alert-success">{decryptVerified}</div>}
              <label className="field-label">AES-GCM Ciphertext Hex (iv || ciphertext)</label>
              <div className="mono-box" style={{ maxHeight: 110, overflow: "auto" }}>
                {encryptedBackup}
              </div>
            </div>
          )}

          <label className="field-label">Restore Keyring from JSON</label>
          <textarea
            className="mono"
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{"authorityKeyPair": {...}, "discoveryKeyPair": {...}, ...}'
          />
          <button
            className="btn btn-sm"
            style={{ marginTop: 8 }}
            onClick={handleImportJson}
            disabled={!importText.trim() || busy}
          >
            <Upload size={13} />
            Import Keyring JSON
          </button>
        </div>

        <div className="card">
          <h3>
            <ShieldCheck size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Pay Address Cryptographic Inspector
          </h3>
          <p className="subtitle">
            Paste any AnomaPay Pay Address to verify its 135-byte structure, CRC32 checksum, and
            inspect the 4 embedded public keys.
          </p>
          <textarea
            className="mono"
            rows={4}
            value={checkAddr}
            onChange={(e) => setCheckAddr(e.target.value)}
            placeholder="Paste an AnomaPay Pay Address..."
          />
          {addrValidation && (
            <div style={{ marginTop: 12 }}>
              {addrValidation.valid && addrValidation.hexKeys ? (
                <>
                  <div className="alert-success">
                    Valid 135-byte AnomaPay Pay Address (CRC32 checksum verified).
                  </div>
                  <div className="mono-box">
                    <div>Authority: {addrValidation.hexKeys.authorityPublicKey}</div>
                    <div>Discovery: {addrValidation.hexKeys.discoveryPublicKey}</div>
                    <div>Encryption: {addrValidation.hexKeys.encryptionPublicKey}</div>
                    <div>NK Commit: {addrValidation.hexKeys.nullifierKeyCommitment}</div>
                  </div>
                </>
              ) : (
                <div className="alert-error">{addrValidation.error}</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
