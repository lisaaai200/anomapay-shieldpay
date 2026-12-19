import {
  ActionTree,
  Digest,
  InsufficientResourcesError,
  NullifierKey,
  ParametersDraftResolver,
  PayloadBuilder,
  Resource,
  TransferBuilder,
  getConsumedResources,
  getCreatedResources,
  getOwnedCreatedResources,
  getUserPublicKeysFromKeyring,
  selectTransferResources,
  type AppResource,
  type Parameters,
  type UserKeyring,
  type UserPublicKeys,
} from "@anomaorg/anoma-app-sdk";
import {
  bigIntReplacer,
  generateRandomBytes,
  toHex,
} from "@anomaorg/anoma-app-sdk/primitives";
import {
  BSC_NETWORKS,
  buildSandboxChainConfig,
  ensureSdk,
  formatTokenAmountExact,
  getBscToken,
  isSupportedTokenSymbol,
  parseTokenAmount,
  validatePayAddress,
  type BscNetworkKey,
  type PublicKeysHex,
  type SupportedTokenSymbol,
} from "./sdk.ts";

export interface PayrollRow {
  lineNumber: number;
  name: string;
  role: string;
  payAddress: string;
  amount: string;
  token: string;
}

export interface ValidatedPayrollRow extends PayrollRow {
  valid: boolean;
  error?: string;
  tokenSymbol?: SupportedTokenSymbol;
  amountRaw?: bigint;
  publicKeys?: UserPublicKeys;
  hexKeys?: PublicKeysHex;
}

export interface ConsumedResourceSummary {
  index: number;
  token: SupportedTokenSymbol;
  quantityRaw: string;
  quantityFormatted: string;
  commitmentHex: string;
  nullifierHex: string;
  labelRef: string;
  logicRef: string;
}

export interface CreatedResourceSummary {
  index: number;
  kind: "recipient" | "change-back";
  recipientName: string;
  recipientRole: string;
  token: SupportedTokenSymbol;
  quantityRaw: string;
  quantityFormatted: string;
  commitmentHex: string;
  nonce: string;
  nkCommitment: string;
}

export interface TokenBatchSummary {
  token: SupportedTokenSymbol;
  tokenAddress: string;
  decimals: number;
  vaultBalanceFormatted: string;
  totalPayoutFormatted: string;
  changeBackFormatted: string;
  recipientCount: number;
}

export interface PrivacyLeakRow {
  field: string;
  publicBscErc20: string;
  anomaPayShielded: string;
  status: "hidden" | "partial";
}

export interface PrivacyXRayReport {
  exposedOnPublicBsc: {
    txType: string;
    senderVisible: string;
    recipientsVisible: Array<{
      name: string;
      role: string;
      simulatedEvmAddress: string;
      amount: string;
      token: string;
    }>;
    leakedInsights: string[];
  };
  visibleOnAnomaPayShielded: {
    txType: string;
    actionTreeRoot: string;
    consumedNullifiers: string[];
    createdCommitments: string[];
    zkComplianceProof: string;
    remainingMetadata: string[];
  };
  comparisonTable: PrivacyLeakRow[];
}

export interface ShieldedPayrollBatchResult {
  mode: "sandbox-simulation";
  backendSubmitted: false;
  network: BscNetworkKey;
  chainId: number;
  networkName: string;
  createdAt: string;
  recipientCount: number;
  tokenSummaries: TokenBatchSummary[];
  actionTreeRoot: string;
  actionTreeWitness: string;
  authorizationSignatureHex: string;
  consumedResources: ConsumedResourceSummary[];
  createdResources: CreatedResourceSummary[];
  changeBackCount: number;
  parametersPayload: Parameters;
  parametersPayloadJson: string;
  privacyXRay: PrivacyXRayReport;
}

function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

/**
 * Parses a payroll CSV with columns: name,role,payAddress,amount,token
 */
export function parsePayrollCsv(csvText: string): PayrollRow[] {
  const rawLines = csvText.replace(/\r\n/g, "\n").split("\n");
  const rows: PayrollRow[] = [];
  let headerSeen = false;

  for (let idx = 0; idx < rawLines.length; idx++) {
    const trimmed = rawLines[idx].trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const cols = splitCsvLine(trimmed);
    if (!headerSeen && cols[0]?.toLowerCase() === "name" && cols[2]?.toLowerCase().includes("pay")) {
      headerSeen = true;
      continue;
    }
    headerSeen = true;
    rows.push({
      lineNumber: idx + 1,
      name: cols[0] ?? "",
      role: cols[1] ?? "",
      payAddress: cols[2] ?? "",
      amount: cols[3] ?? "",
      token: (cols[4] ?? "USDC").toUpperCase(),
    });
  }
  return rows;
}

export function validatePayrollRows(
  rows: PayrollRow[],
  network: BscNetworkKey = "bsc"
): ValidatedPayrollRow[] {
  return rows.map((row) => {
    if (!row.name.trim()) {
      return { ...row, valid: false, error: "Recipient name is required." };
    }
    const tokenUpper = row.token.trim().toUpperCase();
    if (!isSupportedTokenSymbol(tokenUpper)) {
      return {
        ...row,
        valid: false,
        error: "Unsupported token \"" + row.token + "\". Use USDC, USDT, or WBNB.",
      };
    }
    const addrRes = validatePayAddress(row.payAddress);
    if (!addrRes.valid || !addrRes.publicKeys) {
      return {
        ...row,
        valid: false,
        tokenSymbol: tokenUpper,
        error: addrRes.error ?? "Invalid AnomaPay Pay Address.",
      };
    }
    try {
      const tokenMeta = getBscToken(network, tokenUpper);
      const amountRaw = parseTokenAmount(row.amount, tokenMeta.decimals);
      return {
        ...row,
        token: tokenUpper,
        tokenSymbol: tokenUpper,
        amountRaw,
        publicKeys: addrRes.publicKeys,
        hexKeys: addrRes.hexKeys,
        valid: true,
      };
    } catch (err) {
      return {
        ...row,
        tokenSymbol: tokenUpper,
        valid: false,
        error: err instanceof Error ? err.message : "Invalid amount.",
      };
    }
  });
}

export interface BuildPayrollBatchOptions {
  rows: PayrollRow[];
  senderKeyring: UserKeyring;
  network?: BscNetworkKey;
  /**
   * Optional explicit sandbox vault balances per token (as decimal strings, e.g. { USDC: "25000" }).
   * If omitted for a token used in the payroll, a sandbox UTXO is auto-funded at totalPayout + 25%
   * (rounded up) to demonstrate real shielded change-back resource generation.
   */
  sandboxVaultBalances?: Partial<Record<SupportedTokenSymbol, string>>;
}

function deterministicMockEvmAddress(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    h1 = Math.imul(h1 ^ seed.charCodeAt(i), 0x01000193);
    h2 = Math.imul(h2 ^ (seed.charCodeAt(i) + i), 0x85ebca6b);
  }
  const hex = (
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0")
  ).repeat(3).slice(0, 40);
  return "0x" + hex;
}

/**
 * Builds a real WASM-backed AnomaPay shielded multi-recipient payroll batch.
 * Uses TransferBuilder, ParametersDraftResolver, selectTransferResources, PayloadBuilder,
 * Resource, NullifierKey, and ActionTree from @anomaorg/anoma-app-sdk v2.0.1.
 */
export async function buildShieldedPayrollBatch(
  options: BuildPayrollBatchOptions
): Promise<ShieldedPayrollBatchResult> {
  await ensureSdk();
  const network: BscNetworkKey = options.network ?? "bsc";
  const netMeta = BSC_NETWORKS[network];

  if (options.rows.length === 0) {
    throw new Error("Payroll batch is empty. Provide at least one recipient row.");
  }

  const validated = validatePayrollRows(options.rows, network);
  const invalidRows = validated.filter((r) => !r.valid);
  if (invalidRows.length > 0) {
    const first = invalidRows[0];
    throw new Error(
      "Payroll validation failed at line " + first.lineNumber + " (" + (first.name || "unnamed") + "): " + first.error
    );
  }

  const senderPublicKeys = getUserPublicKeysFromKeyring(options.senderKeyring);
  const chainConfig = buildSandboxChainConfig(network, senderPublicKeys);
  const transferBuilder = await TransferBuilder.init(chainConfig.transferLogicVerifyingKey);

  // Group total required payout by token symbol
  const totalsByToken = new Map<SupportedTokenSymbol, { total: bigint; count: number }>();
  for (const row of validated) {
    const sym = row.tokenSymbol!;
    const prev = totalsByToken.get(sym) ?? { total: 0n, count: 0 };
    totalsByToken.set(sym, { total: prev.total + row.amountRaw!, count: prev.count + 1 });
  }

  // Mint local sandbox UTXOs owned by senderKeyring using real WASM Resource creation
  const sandboxResources: AppResource[] = [];
  const vaultBalanceRawByToken = new Map<SupportedTokenSymbol, bigint>();

  for (const [sym, info] of totalsByToken.entries()) {
    const tokenMeta = getBscToken(network, sym);
    let balanceRaw: bigint;
    const explicitBalance = options.sandboxVaultBalances?.[sym];
    if (explicitBalance !== undefined) {
      balanceRaw = parseTokenAmount(explicitBalance, tokenMeta.decimals);
    } else {
      // Default sandbox funding: payout + 25% buffer so change-back UTXO is always exercised
      const buffer = info.total / 4n;
      const minUnit = 10n ** BigInt(tokenMeta.decimals);
      balanceRaw = info.total + (buffer > 0n ? buffer : minUnit);
    }
    vaultBalanceRawByToken.set(sym, balanceRaw);

    const baseResource = transferBuilder.client.createTransferResource({
      forwarderAddress: chainConfig.forwarderAddress,
      quantity: balanceRaw,
      receiverPublicKeys: senderPublicKeys,
      token: tokenMeta.address,
    });
    const withRealNonce = baseResource.withNonce(
      Digest.fromBytes(generateRandomBytes(32))
    );
    const encoded = withRealNonce.encode();
    const appResource: AppResource = {
      ...encoded,
      chainId: chainConfig.chainId,
      network: chainConfig.network,
      erc20TokenAddress: tokenMeta.address,
      forwarder: chainConfig.forwarderAddress,
    };
    sandboxResources.push(appResource);

    // Explicitly verify UTXO selection via SDK selectTransferResources
    const tokenResources = sandboxResources.filter(
      (r) => r.erc20TokenAddress.toLowerCase() === tokenMeta.address.toLowerCase()
    );
    selectTransferResources(tokenResources, info.total);
  }

  // Resolve multi-recipient transfer + automatic change-back using ParametersDraftResolver
  const resolver = new ParametersDraftResolver(
    transferBuilder,
    senderPublicKeys,
    options.senderKeyring.nullifierKeyPair.nk,
    chainConfig
  );

  for (const row of validated) {
    resolver.addReceiver({
      type: "AnomaAddress",
      userPublicKeys: row.publicKeys!,
      token: getBscToken(network, row.tokenSymbol!),
      quantity: row.amountRaw!,
    });
  }

  const resolved = resolver.build(sandboxResources);

  // Build and cryptographically sign the AnomaPay Parameters payload
  const payloadBuilder = new PayloadBuilder(resolved).withAuthorization(
    options.senderKeyring.authorityKeyPair.privateKey
  );
  const parametersPayload = payloadBuilder.build();
  const parametersPayloadJson = JSON.stringify(parametersPayload, bigIntReplacer, 2);

  const senderNk = new NullifierKey(options.senderKeyring.nullifierKeyPair.nk);
  const consumedEntries = getConsumedResources(parametersPayload);
  const createdEntries = getCreatedResources(parametersPayload);
  const ownedChangeEntries = getOwnedCreatedResources(
    createdEntries,
    options.senderKeyring.encryptionKeyPair.publicKey
  );
  const ownedChangeCommitments = new Set(
    ownedChangeEntries.map((c) => Resource.decode(c.resource).commitment().toHex())
  );

  // Map token contract address -> symbol
  const tokenByAddr = new Map<string, SupportedTokenSymbol>();
  for (const sym of Object.keys(netMeta.tokens) as SupportedTokenSymbol[]) {
    tokenByAddr.set(netMeta.tokens[sym].address.toLowerCase(), sym);
  }

  // Build ordered action tags for the real WASM ActionTree
  const actionTags: Digest[] = [];
  const consumedSummaries: ConsumedResourceSummary[] = [];
  const createdSummaries: CreatedResourceSummary[] = [];

  let consumedIdx = 0;
  let createdIdx = 0;
  let recipientCursor = 0;

  for (const entry of parametersPayload.resources) {
    if ("consumed" in entry) {
      const decoded = Resource.decode(entry.consumed.resource);
      const nullifier = decoded.nullifier(senderNk);
      const commitment = decoded.commitment();
      actionTags.push(nullifier);

      // Match token from sandboxResources by commitment or labelRef
      const matchedSandbox = sandboxResources.find(
        (r) => r.labelRef === entry.consumed.resource.labelRef
      );
      const sym =
        (matchedSandbox
          ? tokenByAddr.get(matchedSandbox.erc20TokenAddress.toLowerCase())
          : undefined) ?? "USDC";
      const dec = getBscToken(network, sym).decimals;
      const qty = BigInt(entry.consumed.resource.quantity);

      consumedSummaries.push({
        index: consumedIdx++,
        token: sym,
        quantityRaw: qty.toString(),
        quantityFormatted: formatTokenAmountExact(qty, dec),
        commitmentHex: commitment.toHex(),
        nullifierHex: nullifier.toHex(),
        labelRef: entry.consumed.resource.labelRef,
        logicRef: entry.consumed.resource.logicRef,
      });
    } else {
      const decoded = Resource.decode(entry.created.resource);
      const commitment = decoded.commitment();
      const commitmentHex = commitment.toHex();
      actionTags.push(commitment);

      const tokenAddr = entry.created.witnessData.TokenTransferPersistent?.tokenContractAddress;
      const sym =
        (tokenAddr ? tokenByAddr.get(tokenAddr.toLowerCase()) : undefined) ?? "USDC";
      const dec = getBscToken(network, sym).decimals;
      const qty = BigInt(entry.created.resource.quantity);

      const isChange = ownedChangeCommitments.has(commitmentHex) && recipientCursor >= validated.length;
      let recipientName = "Sender Vault (Change-Back)";
      let recipientRole = "Shielded Change UTXO";
      if (!isChange && recipientCursor < validated.length) {
        const row = validated[recipientCursor++];
        recipientName = row.name;
        recipientRole = row.role;
      }

      createdSummaries.push({
        index: createdIdx++,
        kind: isChange ? "change-back" : "recipient",
        recipientName,
        recipientRole,
        token: sym,
        quantityRaw: qty.toString(),
        quantityFormatted: formatTokenAmountExact(qty, dec),
        commitmentHex,
        nonce: entry.created.resource.nonce,
        nkCommitment: entry.created.resource.nkCommitment,
      });
    }
  }

  const actionTree = new ActionTree(actionTags);
  const actionTreeRoot = actionTree.root().toHex();
  const actionTreeWitness = actionTree.toWitness();

  const authSigHex =
    (payloadBuilder.authorizationSignature ? toHex(new Uint8Array(payloadBuilder.authorizationSignature.toBytes())) : undefined) ??
    consumedEntries[0]?.witnessData.TokenTransferPersistent?.senderAuthorizationSignature ??
    "";

  const tokenSummaries: TokenBatchSummary[] = [];
  for (const [sym, info] of totalsByToken.entries()) {
    const tokenMeta = getBscToken(network, sym);
    const vaultRaw = vaultBalanceRawByToken.get(sym) ?? 0n;
    const changeRaw = vaultRaw - info.total;
    tokenSummaries.push({
      token: sym,
      tokenAddress: tokenMeta.address,
      decimals: tokenMeta.decimals,
      vaultBalanceFormatted: formatTokenAmountExact(vaultRaw, tokenMeta.decimals),
      totalPayoutFormatted: formatTokenAmountExact(info.total, tokenMeta.decimals),
      changeBackFormatted: formatTokenAmountExact(changeRaw, tokenMeta.decimals),
      recipientCount: info.count,
    });
  }

  const changeBackCount = createdSummaries.filter((c) => c.kind === "change-back").length;

  const privacyXRay: PrivacyXRayReport = {
    exposedOnPublicBsc: {
      txType: "ERC-20 disperseToken / multi-transfer (Public Mempool & BscScan)",
      senderVisible: "0x7A9f...4B12 (Treasury Multisig — permanently linked to company)",
      recipientsVisible: validated.map((r) => ({
        name: r.name,
        role: r.role,
        simulatedEvmAddress: deterministicMockEvmAddress(r.payAddress),
        amount: r.amount,
        token: r.tokenSymbol!,
      })),
      leakedInsights: [
        "Exact salary / bounty of every contributor & AI agent is permanently indexed on BscScan.",
        "Competitors can reconstruct team headcount, burn rate, and compensation bands.",
        "Recipients can inspect each other\x27s salaries and trace the treasury\x27s remaining balance.",
        "Every recipient wallet is permanently graph-linked to the employer treasury.",
      ],
    },
    visibleOnAnomaPayShielded: {
      txType: "AnomaPay Shielded Resource Machine Action (Protocol Adapter on BNB Chain)",
      actionTreeRoot,
      consumedNullifiers: consumedSummaries.map((c) => c.nullifierHex),
      createdCommitments: createdSummaries.map((c) => c.commitmentHex),
      zkComplianceProof: "Pending AnomaPay Proving Backend (sandbox-simulation mode)",
      remainingMetadata: [
        "Transaction block timestamp & gas relayer / protocol adapter call on BNB Chain.",
        "Action arity: " + consumedSummaries.length + " consumed nullifier(s), " + createdSummaries.length + " created commitment(s) (includes change-back).",
        "Public deposit/withdraw boundary amounts only when entering or exiting the shielded pool.",
      ],
    },
    comparisonTable: [
      {
        field: "Treasury / Sender Identity",
        publicBscErc20: "Exposed 0x address on BscScan",
        anomaPayShielded: "Hidden — only opaque nullifier hash(es) published",
        status: "hidden",
      },
      {
        field: "Recipient Addresses (" + validated.length + " payees)",
        publicBscErc20: "All " + validated.length + " 0x addresses in calldata & Transfer logs",
        anomaPayShielded: "Hidden — encrypted to each recipient\x27s AnomaPay Pay Address",
        status: "hidden",
      },
      {
        field: "Individual Salaries / Bounties",
        publicBscErc20: "Exact token amounts visible in Transfer(from,to,value) events",
        anomaPayShielded: "Hidden inside Pedersen/hash resource commitments + ZK balance proof",
        status: "hidden",
      },
      {
        field: "Treasury Change-Back Balance",
        publicBscErc20: "Full remaining ERC-20 balance trivially queryable via balanceOf()",
        anomaPayShielded: "Hidden — indistinguishable change commitment returned to sender",
        status: "hidden",
      },
      {
        field: "Action Size & Block Timestamp",
        publicBscErc20: "Exact recipient count & block time visible",
        anomaPayShielded: "Metadata remains: action arity (" + consumedSummaries.length + " in / " + createdSummaries.length + " out) & block time",
        status: "partial",
      },
    ],
  };

  return {
    mode: "sandbox-simulation",
    backendSubmitted: false,
    network,
    chainId: netMeta.chainId,
    networkName: netMeta.name,
    createdAt: new Date().toISOString(),
    recipientCount: validated.length,
    tokenSummaries,
    actionTreeRoot,
    actionTreeWitness,
    authorizationSignatureHex: authSigHex,
    consumedResources: consumedSummaries,
    createdResources: createdSummaries,
    changeBackCount,
    parametersPayload,
    parametersPayloadJson,
    privacyXRay,
  };
}


export interface ShieldedAuditBundle {
  schema: "anomapay-shieldpay-audit/v1";
  generatedAt: string;
  mode: ShieldedPayrollBatchResult["mode"];
  backendSubmitted: boolean;
  network: BscNetworkKey;
  networkName: string;
  chainId: number;
  recipientCount: number;
  changeBackCount: number;
  actionTreeRoot: string;
  authorizationSignatureHex: string;
  tokenSummaries: TokenBatchSummary[];
  consumedNullifiers: string[];
  createdCommitments: string[];
  privacyScore: {
    hiddenFields: number;
    totalFields: number;
    partialMetadataFields: number;
  };
  parametersPayload: Parameters;
}

export function buildAuditBundleJson(result: ShieldedPayrollBatchResult): string {
  const hiddenFields = result.privacyXRay.comparisonTable.filter((r) => r.status === "hidden").length;
  const totalFields = result.privacyXRay.comparisonTable.length;
  const bundle: ShieldedAuditBundle = {
    schema: "anomapay-shieldpay-audit/v1",
    generatedAt: result.createdAt,
    mode: result.mode,
    backendSubmitted: result.backendSubmitted,
    network: result.network,
    networkName: result.networkName,
    chainId: result.chainId,
    recipientCount: result.recipientCount,
    changeBackCount: result.changeBackCount,
    actionTreeRoot: result.actionTreeRoot,
    authorizationSignatureHex: result.authorizationSignatureHex,
    tokenSummaries: result.tokenSummaries,
    consumedNullifiers: result.consumedResources.map((c) => c.nullifierHex),
    createdCommitments: result.createdResources.map((c) => c.commitmentHex),
    privacyScore: {
      hiddenFields,
      totalFields,
      partialMetadataFields: totalFields - hiddenFields,
    },
    parametersPayload: result.parametersPayload,
  };
  return JSON.stringify(bundle, bigIntReplacer, 2);
}

export function buildPrivacyAuditMarkdown(result: ShieldedPayrollBatchResult): string {
  const hiddenFields = result.privacyXRay.comparisonTable.filter((r) => r.status === "hidden").length;
  const totalFields = result.privacyXRay.comparisonTable.length;
  const lines: string[] = [
    "# AnomaPay ShieldPay — On-Chain Privacy X-Ray Report",
    "",
    `- **Generated:** ${result.createdAt}`,
    `- **Network:** ${result.networkName} (chainId ${result.chainId})`,
    `- **Mode:** ${result.mode} (backendSubmitted: ${result.backendSubmitted})`,
    `- **Privacy Coverage:** ${hiddenFields}/${totalFields} sensitive fields cryptographically hidden`,
    `- **WASM ActionTree Root:** \`${result.actionTreeRoot}\``,
    `- **Consumed Nullifiers:** ${result.consumedResources.length}`,
    `- **Created Commitments:** ${result.createdResources.length} (includes ${result.changeBackCount} change-back UTXO(s))`,
    "",
    "## Field-by-Field Threat Model Comparison",
    "",
    "| On-Chain Signal | Public BNB Chain ERC-20 | AnomaPay ShieldPay | Status |",
    "|---|---|---|---|",
    ...result.privacyXRay.comparisonTable.map(
      (r) => `| ${r.field} | ${r.publicBscErc20} | ${r.anomaPayShielded} | ${r.status === "hidden" ? "Hidden" : "Metadata Remains"} |`
    ),
    "",
    "## Honest Metadata Disclosure",
    "",
    ...result.privacyXRay.visibleOnAnomaPayShielded.remainingMetadata.map((m) => `- ${m}`),
    "",
  ];
  return lines.join("\n");
}

export { InsufficientResourcesError };
