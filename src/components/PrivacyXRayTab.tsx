import { AlertTriangle, Download, Eye, EyeOff, Play, ShieldCheck } from "lucide-react";
import { buildPrivacyAuditMarkdown, type ShieldedPayrollBatchResult } from "../core/payroll.ts";
import { shortenHex } from "../core/sdk.ts";

interface PrivacyXRayTabProps {
  batchResult: ShieldedPayrollBatchResult | null;
  onRunSampleBatch: () => void;
  busy: boolean;
}

export function PrivacyXRayTab({
  batchResult,
  onRunSampleBatch,
  busy,
}: PrivacyXRayTabProps) {
  if (!batchResult) {
    return (
      <div className="card">
        <h2>
          <Eye size={18} color="#f0b90b" />
          On-Chain Privacy X-Ray
        </h2>
        <p className="subtitle">
          Run a shielded payroll batch to compare what BscScan exposes in a public ERC-20 batch
          transfer versus what an AnomaPay shielded resource action publishes on BNB Chain.
        </p>
        <button
          className="btn btn-primary"
          onClick={onRunSampleBatch}
          disabled={busy}
        >
          <Play size={14} />
          {busy ? "Computing WASM Batch..." : "Run Sample 4-Recipient Payroll X-Ray"}
        </button>
      </div>
    );
  }

  const { exposedOnPublicBsc, visibleOnAnomaPayShielded, comparisonTable } =
    batchResult.privacyXRay;

  const hiddenCount = comparisonTable.filter((r) => r.status === "hidden").length;
  const totalSignals = comparisonTable.length;
  const shieldPct = Math.round((hiddenCount / Math.max(1, totalSignals)) * 100);

  function handleDownloadReport() {
    if (!batchResult) return;
    const md = buildPrivacyAuditMarkdown(batchResult);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shieldpay-privacy-xray-${batchResult.actionTreeRoot.slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>
              <ShieldCheck size={18} color="#10b981" />
              Privacy Protection Summary — {hiddenCount}/{totalSignals} Sensitive Signals Cryptographically Hidden
            </h2>
            <p className="subtitle" style={{ marginBottom: 0 }}>
              Public BSC ERC-20 leaks 100% of sender, recipients, salaries &amp; treasury change. AnomaPay ShieldPay shields{" "}
              <strong style={{ color: "#34d399" }}>{shieldPct}%</strong> of tracked on-chain signals (only coarse action arity &amp; block timestamp remain).
            </p>
          </div>
          <button className="btn btn-sm" onClick={handleDownloadReport}>
            <Download size={13} />
            Export Privacy Audit (.md)
          </button>
        </div>
      </div>

      <div className="grid-2">
        <div className="card xray-public">
          <h2>
            <AlertTriangle size={18} color="#f43f5e" />
            Public BNB Chain ERC-20 Batch (BscScan)
          </h2>
          <p className="subtitle">{exposedOnPublicBsc.txType}</p>

          <div className="kv-card" style={{ marginBottom: 12 }}>
            <div className="kv-label">Exposed Sender</div>
            <div className="kv-value" style={{ color: "#fda4af" }}>
              {exposedOnPublicBsc.senderVisible}
            </div>
          </div>

          <div className="table-wrap" style={{ marginBottom: 12 }}>
            <table>
              <thead>
                <tr>
                  <th>Contributor</th>
                  <th>Exposed 0x Address</th>
                  <th>Leaked Salary</th>
                </tr>
              </thead>
              <tbody>
                {exposedOnPublicBsc.recipientsVisible.map((r) => (
                  <tr key={r.name + r.simulatedEvmAddress}>
                    <td>
                      <strong>{r.name}</strong>
                      <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>{r.role}</div>
                    </td>
                    <td style={{ fontFamily: "var(--mono)", fontSize: "0.74rem", color: "#fda4af" }}>
                      {shortenHex(r.simulatedEvmAddress, 10, 6)}
                    </td>
                    <td style={{ color: "#fb7185", fontWeight: 700 }}>
                      {r.amount} {r.token}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.82rem", color: "#fecdd3" }}>
            {exposedOnPublicBsc.leakedInsights.map((item) => (
              <li key={item} style={{ marginBottom: 4 }}>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="card xray-shielded">
          <h2>
            <ShieldCheck size={18} color="#10b981" />
            AnomaPay ShieldPay Action (BNB Chain)
          </h2>
          <p className="subtitle">{visibleOnAnomaPayShielded.txType}</p>

          <div className="kv-card" style={{ marginBottom: 10 }}>
            <div className="kv-label">Action Tree Root (Real WASM Digest)</div>
            <div className="kv-value" style={{ color: "#34d399" }}>
              {visibleOnAnomaPayShielded.actionTreeRoot}
            </div>
          </div>

          <div className="kv-card" style={{ marginBottom: 10 }}>
            <div className="kv-label">
              Consumed Nullifiers ({visibleOnAnomaPayShielded.consumedNullifiers.length}) — Sender
              &amp; Amounts Hidden
            </div>
            <div className="kv-value">
              {visibleOnAnomaPayShielded.consumedNullifiers.map((nf) => (
                <div key={nf}>{shortenHex(nf, 18, 12)}</div>
              ))}
            </div>
          </div>

          <div className="kv-card" style={{ marginBottom: 12 }}>
            <div className="kv-label">
              Created Commitments ({visibleOnAnomaPayShielded.createdCommitments.length}) —
              Recipients, Salaries &amp; Change Indistinguishable
            </div>
            <div className="kv-value">
              {visibleOnAnomaPayShielded.createdCommitments.map((cm) => (
                <div key={cm}>{shortenHex(cm, 18, 12)}</div>
              ))}
            </div>
          </div>

          <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
            <strong style={{ color: "#a7f3d0" }}>Honest Metadata Disclosure:</strong>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              {visibleOnAnomaPayShielded.remainingMetadata.map((m) => (
                <li key={m} style={{ marginBottom: 3 }}>
                  {m}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>
          <EyeOff size={18} color="#10b981" />
          Privacy Threat Model — Field-by-Field Comparison
        </h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>On-Chain Signal</th>
                <th>Public BNB Chain ERC-20</th>
                <th>AnomaPay ShieldPay</th>
                <th>Protection</th>
              </tr>
            </thead>
            <tbody>
              {comparisonTable.map((row) => (
                <tr key={row.field}>
                  <td>
                    <strong>{row.field}</strong>
                  </td>
                  <td style={{ color: "#fda4af" }}>{row.publicBscErc20}</td>
                  <td style={{ color: "#a7f3d0" }}>{row.anomaPayShielded}</td>
                  <td>
                    {row.status === "hidden" ? (
                      <span className="pill pill-emerald">Hidden</span>
                    ) : (
                      <span className="pill pill-amber">Metadata Remains</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
