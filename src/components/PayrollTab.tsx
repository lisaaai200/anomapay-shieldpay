import { useMemo, useState, type ChangeEvent } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileSpreadsheet,
  Play,
  Shield,
  Upload,
  XCircle,
} from "lucide-react";
import {
  buildAuditBundleJson,
  buildShieldedPayrollBatch,
  parsePayrollCsv,
  validatePayrollRows,
  type ShieldedPayrollBatchResult,
} from "../core/payroll.ts";
import { PAYROLL_PRESETS, SAMPLE_PAYROLL_CSV } from "../core/sampleData.ts";
import {
  shortenHex,
  type BscNetworkKey,
  type UserKeyring,
} from "../core/sdk.ts";

interface PayrollTabProps {
  keyring: UserKeyring | null;
  batchResult: ShieldedPayrollBatchResult | null;
  onBatchComputed: (result: ShieldedPayrollBatchResult) => void;
  onJumpToXRay: () => void;
}

export function PayrollTab({
  keyring,
  batchResult,
  onBatchComputed,
  onJumpToXRay,
}: PayrollTabProps) {
  const [csvText, setCsvText] = useState(SAMPLE_PAYROLL_CSV);
  const [network, setNetwork] = useState<BscNetworkKey>("bsc");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPayload, setShowPayload] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string>("bnb-team");

  function triggerDownload(filename: string, content: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  const parsedRows = useMemo(() => parsePayrollCsv(csvText), [csvText]);
  const validatedRows = useMemo(
    () => validatePayrollRows(parsedRows, network),
    [parsedRows, network]
  );

  const validCount = validatedRows.filter((r) => r.valid).length;
  const invalidCount = validatedRows.length - validCount;

  function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  async function handleRunBatch() {
    if (!keyring) {
      setError("Vault keyring is still initializing. Please wait a moment.");
      return;
    }
    setRunning(true);
    setError(null);
    try {
      const result = await buildShieldedPayrollBatch({
        rows: parsedRows,
        senderKeyring: keyring,
        network,
      });
      onBatchComputed(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div>
      <div className="card">
        <h2>
          <FileSpreadsheet size={18} color="#f0b90b" />
          Private Multi-Recipient Payroll &amp; Bounty Batch
        </h2>
        <p className="subtitle">
          Paste or upload a CSV (<code>name,role,payAddress,amount,token</code>). Every recipient
          Pay Address is cryptographically verified (135-byte CRC32) before building a real WASM
          AnomaPay shielded transaction.
        </p>

        <div className="row" style={{ marginBottom: 12, justifyContent: "space-between" }}>
          <div className="row">
            {PAYROLL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                className={"btn btn-sm" + (activePresetId === preset.id ? " btn-gold" : "")}
                title={preset.description}
                onClick={() => {
                  setActivePresetId(preset.id);
                  setCsvText(preset.csv);
                }}
              >
                {preset.label}
              </button>
            ))}
            <button
              className="btn btn-sm"
              onClick={() =>
                triggerDownload("anomapay-shieldpay-template.csv", SAMPLE_PAYROLL_CSV, "text/csv;charset=utf-8")
              }
            >
              <Download size={13} />
              CSV Template
            </button>
            <label className="btn btn-sm" style={{ cursor: "pointer" }}>
              <Upload size={13} />
              Upload CSV
              <input
                type="file"
                accept=".csv,text/csv"
                style={{ display: "none" }}
                onChange={handleFileUpload}
              />
            </label>
          </div>

          <div className="row">
            <select
              value={network}
              onChange={(e) => setNetwork(e.target.value as BscNetworkKey)}
              style={{ width: "auto" }}
            >
              <option value="bsc">BNB Smart Chain Mainnet (56)</option>
              <option value="bsc-testnet">BNB Smart Chain Testnet (97)</option>
            </select>
            <button
              className="btn btn-primary"
              onClick={handleRunBatch}
              disabled={running || invalidCount > 0 || validatedRows.length === 0 || !keyring}
            >
              <Play size={14} />
              {running ? "Running WASM Builder..." : "Build Real WASM Shielded Batch"}
            </button>
          </div>
        </div>

        <textarea
          className="mono"
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
        />

        {error && (
          <div className="alert-error" style={{ marginTop: 12 }}>
            {error}
          </div>
        )}

        <div style={{ marginTop: 16 }}>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>
              Live Cryptographic Validation ({validCount}/{validatedRows.length} valid)
            </h3>
            {invalidCount > 0 ? (
              <span className="pill pill-rose">{invalidCount} invalid row(s)</span>
            ) : (
              <span className="pill pill-emerald">All Pay Addresses CRC32 Verified</span>
            )}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Line</th>
                  <th>Recipient</th>
                  <th>Role</th>
                  <th>Amount</th>
                  <th>Pay Address</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {validatedRows.map((row) => (
                  <tr key={row.lineNumber + "-" + row.name}>
                    <td>{row.lineNumber}</td>
                    <td>
                      <strong>{row.name || "—"}</strong>
                    </td>
                    <td style={{ color: "var(--muted)" }}>{row.role || "—"}</td>
                    <td>
                      <strong>{row.amount}</strong> {row.token}
                    </td>
                    <td style={{ fontFamily: "var(--mono)", fontSize: "0.76rem" }}>
                      {shortenHex(row.payAddress, 14, 10)}
                    </td>
                    <td>
                      {row.valid ? (
                        <span className="pill pill-emerald">
                          <CheckCircle2 size={12} />
                          Valid
                        </span>
                      ) : (
                        <span className="pill pill-rose" title={row.error}>
                          <XCircle size={12} />
                          {row.error}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {batchResult && (
        <div className="card">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
            <div>
              <h2 style={{ marginBottom: 4 }}>
                <Shield size={18} color="#10b981" />
                Shielded Batch Output (Real WASM Primitives)
              </h2>
              <div className="row">
                <span className="pill pill-amber">mode: {batchResult.mode}</span>
                <span className="pill pill-gold">
                  {batchResult.networkName} (chainId {batchResult.chainId})
                </span>
                <span className="pill pill-emerald">
                  {batchResult.consumedResources.length} nullifiers /{" "}
                  {batchResult.createdResources.length} commitments (
                  {batchResult.changeBackCount} change-back)
                </span>
              </div>
            </div>
            <button className="btn btn-emerald" onClick={onJumpToXRay}>
              Inspect On-Chain Privacy X-Ray
            </button>
          </div>

          <div className="grid-3" style={{ marginBottom: 14 }}>
            {batchResult.tokenSummaries.map((t) => (
              <div className="kv-card" key={t.token}>
                <div className="kv-label">{t.token} Shielded Flow</div>
                <div className="stat-value">
                  {t.totalPayoutFormatted} {t.token}
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4 }}>
                  Sandbox Vault: {t.vaultBalanceFormatted} {t.token}
                  <br />
                  Shielded Change-Back: <strong style={{ color: "#10b981" }}>{t.changeBackFormatted} {t.token}</strong>
                </div>
              </div>
            ))}
          </div>

          <div className="grid-2" style={{ marginBottom: 14 }}>
            <div className="kv-card">
              <div className="kv-label">WASM ActionTree Root (Digest)</div>
              <div className="kv-value" style={{ color: "#10b981" }}>
                {batchResult.actionTreeRoot}
              </div>
            </div>
            <div className="kv-card">
              <div className="kv-label">secp256k1 Authority Signature</div>
              <div className="kv-value">{batchResult.authorizationSignatureHex}</div>
            </div>
          </div>

          <h3>Consumed Sandbox UTXO Nullifiers ({batchResult.consumedResources.length})</h3>
          <div className="table-wrap" style={{ marginBottom: 16 }}>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Amount</th>
                  <th>Nullifier (Published On-Chain)</th>
                  <th>Consumed Commitment</th>
                </tr>
              </thead>
              <tbody>
                {batchResult.consumedResources.map((c) => (
                  <tr key={c.nullifierHex}>
                    <td>{c.index}</td>
                    <td>
                      <strong>
                        {c.quantityFormatted} {c.token}
                      </strong>
                    </td>
                    <td style={{ fontFamily: "var(--mono)", fontSize: "0.75rem", color: "#f0b90b" }}>
                      {c.nullifierHex}
                    </td>
                    <td style={{ fontFamily: "var(--mono)", fontSize: "0.75rem", color: "var(--muted)" }}>
                      {shortenHex(c.commitmentHex, 14, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>
            Created Shielded Resource Commitments ({batchResult.createdResources.length})
          </h3>
          <div className="table-wrap" style={{ marginBottom: 16 }}>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Type</th>
                  <th>Recipient</th>
                  <th>Amount</th>
                  <th>Commitment (Published On-Chain)</th>
                </tr>
              </thead>
              <tbody>
                {batchResult.createdResources.map((cr) => (
                  <tr key={cr.commitmentHex}>
                    <td>{cr.index}</td>
                    <td>
                      {cr.kind === "change-back" ? (
                        <span className="pill pill-amber">CHANGE-BACK</span>
                      ) : (
                        <span className="pill pill-emerald">PAYOUT</span>
                      )}
                    </td>
                    <td>
                      <strong>{cr.recipientName}</strong>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                        {cr.recipientRole}
                      </div>
                    </td>
                    <td>
                      <strong>
                        {cr.quantityFormatted} {cr.token}
                      </strong>
                    </td>
                    <td style={{ fontFamily: "var(--mono)", fontSize: "0.75rem", color: "#10b981" }}>
                      {cr.commitmentHex}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
            <button
              className="btn btn-sm"
              onClick={() => setShowPayload((v) => !v)}
            >
              {showPayload ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {showPayload
                ? "Hide Backend Parameters Payload JSON"
                : "Inspect Backend Parameters Payload JSON"}
            </button>
            <div className="row">
              <button
                className="btn btn-sm"
                onClick={() =>
                  triggerDownload(
                    `shieldpay-audit-${batchResult.network}-${batchResult.actionTreeRoot.slice(0, 10)}.json`,
                    buildAuditBundleJson(batchResult),
                    "application/json;charset=utf-8"
                  )
                }
              >
                <Download size={13} />
                Download Audit Receipt (.json)
              </button>
              <button
                className="btn btn-sm"
                onClick={() => {
                  void navigator.clipboard.writeText(batchResult.parametersPayloadJson);
                  setCopiedPayload(true);
                  setTimeout(() => setCopiedPayload(false), 1600);
                }}
              >
                <Copy size={13} />
                {copiedPayload ? "Copied JSON" : "Copy Payload JSON"}
              </button>
            </div>
          </div>

          {showPayload && (
            <pre className="json-pre">{batchResult.parametersPayloadJson}</pre>
          )}
        </div>
      )}
    </div>
  );
}
