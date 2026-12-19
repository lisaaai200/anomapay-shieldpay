import { useEffect, useState } from "react";
import {
  Bot,
  Eye,
  FileSpreadsheet,
  Info,
  KeyRound,
  Shield,
} from "lucide-react";
import { VaultTab } from "./components/VaultTab.tsx";
import { PayrollTab } from "./components/PayrollTab.tsx";
import { InvoiceTab } from "./components/InvoiceTab.tsx";
import { PrivacyXRayTab } from "./components/PrivacyXRayTab.tsx";
import {
  deriveKeyringFromSeedHex,
  ensureSdk,
  type UserKeyring,
} from "./core/sdk.ts";
import {
  buildShieldedPayrollBatch,
  parsePayrollCsv,
  type ShieldedPayrollBatchResult,
} from "./core/payroll.ts";
import { SAMPLE_PAYROLL_CSV } from "./core/sampleData.ts";

type TabId = "vault" | "payroll" | "invoice" | "xray";

export default function App() {
  const initialSearch =
    typeof window !== "undefined" ? window.location.search : "";
  const hasInvoiceQuery = initialSearch.includes("pay=");

  const [activeTab, setActiveTab] = useState<TabId>(
    hasInvoiceQuery ? "invoice" : "payroll"
  );
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [keyring, setKeyring] = useState<UserKeyring | null>(null);
  const [batchResult, setBatchResult] =
    useState<ShieldedPayrollBatchResult | null>(null);
  const [runningSample, setRunningSample] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await ensureSdk();
        const defaultVault = await deriveKeyringFromSeedHex(
          "0x536869656c645061792d424e422d54726561737572792d32303236",
          "anomapay-shieldpay-bsc-v1"
        );
        if (!cancelled) {
          setKeyring(defaultVault);
          setSdkReady(true);
        }
      } catch (err) {
        if (!cancelled) {
          setSdkError(err instanceof Error ? err.message : String(err));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRunSampleXRay() {
    if (!keyring) return;
    setRunningSample(true);
    try {
      const res = await buildShieldedPayrollBatch({
        rows: parsePayrollCsv(SAMPLE_PAYROLL_CSV),
        senderKeyring: keyring,
        network: "bsc",
      });
      setBatchResult(res);
    } finally {
      setRunningSample(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Shield size={22} />
          </div>
          <div>
            <h1>AnomaPay ShieldPay</h1>
            <p>
              Private Payroll, Multi-Recipient Payouts &amp; AI Agent Payment Studio on BNB Chain
            </p>
          </div>
        </div>

        <div className="status-pills">
          <span className="pill pill-gold">BNB Chain (BSC 56 / Testnet 97)</span>
          {sdkReady ? (
            <span className="pill pill-emerald">
              @anomaorg/anoma-app-sdk v2.0.1 WASM Ready
            </span>
          ) : (
            <span className="pill pill-amber">Loading WASM ARM Bindings...</span>
          )}
        </div>
      </header>

      <div className="sandbox-banner">
        <Info size={18} color="#f0b90b" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Sandbox Simulation Mode (Real WASM Cryptography):</strong> All keyrings,
          135-byte CRC32 Pay Addresses, resource commitments, nullifiers, ActionTree roots, and
          secp256k1 authorization signatures are computed locally via{" "}
          <code>@anomaorg/anoma-app-sdk</code> v2.0.1 Rust/WASM bindings. Vault UTXOs are local
          sandbox simulations and are <strong>not</strong> broadcast to a live AnomaPay proving
          backend or BNB Chain mainnet.
        </div>
      </div>

      {sdkError && (
        <div className="alert-error" style={{ marginTop: 14 }}>
          Failed to initialize WASM SDK: {sdkError}
        </div>
      )}

      <nav className="tabs">
        <button
          className={"tab-btn" + (activeTab === "vault" ? " active" : "")}
          onClick={() => setActiveTab("vault")}
        >
          <KeyRound size={16} />
          1. Vault &amp; Pay Address
        </button>
        <button
          className={"tab-btn" + (activeTab === "payroll" ? " active" : "")}
          onClick={() => setActiveTab("payroll")}
        >
          <FileSpreadsheet size={16} />
          2. Private Batch Payroll
        </button>
        <button
          className={"tab-btn" + (activeTab === "invoice" ? " active" : "")}
          onClick={() => setActiveTab("invoice")}
        >
          <Bot size={16} />
          3. AI Agent Invoices
        </button>
        <button
          className={"tab-btn" + (activeTab === "xray" ? " active" : "")}
          onClick={() => setActiveTab("xray")}
        >
          <Eye size={16} />
          4. On-Chain Privacy X-Ray
        </button>
      </nav>

      <main>
        {activeTab === "vault" && (
          <VaultTab keyring={keyring} onKeyringChange={setKeyring} />
        )}
        {activeTab === "payroll" && (
          <PayrollTab
            keyring={keyring}
            batchResult={batchResult}
            onBatchComputed={setBatchResult}
            onJumpToXRay={() => setActiveTab("xray")}
          />
        )}
        {activeTab === "invoice" && (
          <InvoiceTab keyring={keyring} initialSearch={initialSearch} />
        )}
        {activeTab === "xray" && (
          <PrivacyXRayTab
            batchResult={batchResult}
            onRunSampleBatch={handleRunSampleXRay}
            busy={runningSample}
          />
        )}
      </main>

      <footer className="footer">
        <span>Built for BNB Privacy Hackathon — AnomaPay Track ("Onchain Privacy Made Easy")</span>
        <span>MIT License · Powered by @anomaorg/anoma-app-sdk v2.0.1</span>
      </footer>
    </div>
  );
}
