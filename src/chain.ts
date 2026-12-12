import { keccak_256 } from "@noble/hashes/sha3.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { TOKEN_INSTRUMENTS } from "./codes.js";
import { fromUnits, sameAddress, toUnits, tronAddressHex20, tronBase58Address } from "./formats.js";
import { Finding, SettlementLegEvidence } from "./model.js";
import { CHAIN_NAMES, chainFamily, DEFAULT_RPC, ENV_NAMES, lookupAsset, tokenAddress } from "./registry.js";

/** One JSON-RPC call. Implementations must not be asked for logs over a range or for an account history. */
export interface JsonRpc {
  request(url: string, method: string, params: unknown[]): Promise<unknown>;
}

export const httpRpc: JsonRpc = {
  async request(url, method, params) {
    if (method.startsWith("wallet/") || method.startsWith("walletsolidity/")) {
      const res = await fetch(`${url.replace(/\/$/, "")}/${method}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(params[0] ?? {}),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`${method} HTTP ${res.status}`);
      const body = (await res.json()) as { Error?: string };
      if (typeof body?.Error === "string") throw new Error(body.Error);
      return body;
    }
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`${method} HTTP ${res.status}`);
    const body = (await res.json()) as { result?: unknown; error?: { message?: string } };
    if (body.error) throw new Error(body.error.message ?? "rpc error");
    return body.result ?? null;
  },
};

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

export function resolveEndpoints(chainId: string, overrides: Record<string, string> = {}, env: NodeJS.ProcessEnv = process.env): string[] {
  if (overrides[chainId]) return [overrides[chainId]];
  const fromEnv = env[ENV_NAMES[chainId] ?? ""];
  if (fromEnv) return [fromEnv];
  return DEFAULT_RPC[chainId] ?? [];
}

async function call(rpc: JsonRpc, urls: string[], method: string, params: unknown[]): Promise<unknown> {
  let last = "no endpoint";
  for (const url of urls) {
    try {
      return await rpc.request(url, method, params);
    } catch (err) {
      last = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(last);
}

function hex(n: bigint | number): string {
  return "0x" + BigInt(n).toString(16);
}

function topicAddress(topic: string): string {
  return "0x" + topic.slice(-40).toLowerCase();
}

interface EvmLog {
  address: string;
  topics: string[];
  data: string;
  logIndex?: string;
}

interface EvmReceipt {
  status?: string;
  blockNumber?: string;
  blockHash?: string;
  logs?: EvmLog[];
}

function disclaimer(): Finding {
  return {
    rule: "SLE-059",
    level: "info",
    message: "The chain check confirms what one transaction contains. It does not decide legal finality.",
  };
}

/**
 * Verifies the single transaction named by the evidence against a public ledger.
 * Reads that transaction only: no log range, no account history, no statement.
 */
export async function verifyOnChain(ev: SettlementLegEvidence, rpc: JsonRpc, overrides: Record<string, string> = {}): Promise<Finding[]> {
  const chainId = ev.ledger.chainId;
  const family = chainFamily(chainId);
  if (ev.ledgerTransaction.type !== "TXHS" || !family) {
    return [{ rule: "SLE-050", level: "info", message: "no public-chain check for this ledger; the record was validated against the profile only" }];
  }
  if (!TOKEN_INSTRUMENTS.has(ev.instrument.type) && !ev.asset.tokenId) {
    return [{ rule: "SLE-050", level: "info", message: "on-chain check applies to a token transfer; this leg has no token identifier" }];
  }
  const urls = chainId ? resolveEndpoints(chainId, overrides) : [];
  if (urls.length === 0) {
    return [{ rule: "SLE-050", level: "error", message: `no RPC endpoint configured for ${chainId}. Pass --rpc ${chainId}=<url>.` }];
  }
  try {
    const findings =
      family === "eip155" ? await verifyEvm(ev, rpc, urls) : family === "solana" ? await verifySolana(ev, rpc, urls) : await verifyTron(ev, rpc, urls);
    findings.push(disclaimer());
    return findings;
  } catch (err) {
    return [{ rule: "SLE-050", level: "error", message: `ledger read failed: ${err instanceof Error ? err.message : String(err)}` }, disclaimer()];
  }
}

async function verifyEvm(ev: SettlementLegEvidence, rpc: JsonRpc, urls: string[]): Promise<Finding[]> {
  const out: Finding[] = [];
  const txid = ev.ledgerTransaction.id;
  const receipt = (await call(rpc, urls, "eth_getTransactionReceipt", [txid])) as EvmReceipt | null;
  if (!receipt) {
    const level = ev.finality.status === "PEND" ? "warning" : "error";
    out.push({ rule: "SLE-051", level, message: `no receipt for ${txid}. ${ev.finality.status === "PEND" ? "That fits a pending claim." : "A " + ev.finality.status + " claim needs a receipt."}` });
    return out;
  }
  const ok = BigInt(receipt.status ?? "0x0") === 1n;
  if (!ok) {
    out.push({
      rule: "SLE-051",
      level: ev.finality.status === "RVSD" ? "pass" : "error",
      message: ev.finality.status === "RVSD" ? "the transaction reverted, which agrees with finality RVSD" : "the transaction reverted, so it did not settle the leg",
    });
    return out;
  }
  out.push({ rule: "SLE-051", level: "pass", message: `receipt found in block ${Number(receipt.blockNumber)} and the transaction succeeded` });

  const blockNumber = Number(receipt.blockNumber);
  if (ev.ledgerTransaction.blockNumber !== undefined && ev.ledgerTransaction.blockNumber !== blockNumber) {
    out.push({ rule: "SLE-051", level: "error", message: `record says block ${ev.ledgerTransaction.blockNumber}; the receipt is in block ${blockNumber}` });
  }
  if (ev.ledgerTransaction.blockHash && receipt.blockHash && ev.ledgerTransaction.blockHash.toLowerCase() !== receipt.blockHash.toLowerCase()) {
    out.push({ rule: "SLE-051", level: "error", message: "block hash does not match the receipt" });
  }

  const token = (ev.asset.tokenId ? tokenAddress(ev.asset.tokenId) : "").toLowerCase();
  const logs = receipt.logs ?? [];
  let indexed = logs.map((log, index) => ({ log, index }));
  if (ev.ledgerTransaction.eventIndex !== undefined) {
    const one = indexed.find((l) => l.index === ev.ledgerTransaction.eventIndex);
    if (!one) {
      out.push({ rule: "SLE-052", level: "error", message: `eventIndex ${ev.ledgerTransaction.eventIndex} is outside the ${logs.length} logs of this transaction` });
      return out;
    }
    indexed = [one];
  }
  const transfers = indexed.filter((l) => l.log.address.toLowerCase() === token && l.log.topics[0]?.toLowerCase() === TRANSFER_TOPIC && l.log.topics.length >= 3);
  if (transfers.length === 0) {
    out.push({ rule: "SLE-052", level: "error", message: `no ${ev.asset.symbol ?? "token"} transfer of ${token || "the named asset"} in this transaction` });
    return out;
  }

  const decimals = ev.asset.decimals ?? lookupAsset(ev.asset.tokenId ?? "")?.decimals;
  if (decimals === undefined) {
    out.push({ rule: "SLE-052", level: "error", message: "asset decimals are unknown, so the on-chain amount cannot be compared" });
    return out;
  }
  const wanted = toUnits(ev.tokenQuantity ?? ev.amount.value, decimals);
  const hit = transfers.find((l) => {
    const to = topicAddress(l.log.topics[2] ?? "");
    const from = topicAddress(l.log.topics[1] ?? "");
    const value = BigInt(l.log.data);
    if (value !== wanted) return false;
    if (ev.receiver && !sameAddress(ev.ledger.chainId, to, ev.receiver.address)) return false;
    if (ev.sender && !sameAddress(ev.ledger.chainId, from, ev.sender.address)) return false;
    return true;
  });
  if (!hit) {
    const seen = transfers.map((l) => `${fromUnits(BigInt(l.log.data), decimals)} to ${topicAddress(l.log.topics[2] ?? "")}`).join("; ");
    out.push({ rule: "SLE-052", level: "error", message: `no transfer of ${fromUnits(wanted, decimals)} to ${ev.receiver?.address ?? "the stated receiver"}. This transaction has: ${seen}` });
  } else {
    out.push({
      rule: "SLE-052",
      level: "pass",
      message: `transfer of ${fromUnits(wanted, decimals)} ${ev.amount.currency} to ${topicAddress(hit.log.topics[2] ?? "")} matches (log ${hit.index} of this transaction)`,
    });
  }

  out.push(...(await checkBinding(ev, async () => {
    const tx = (await call(rpc, urls, "eth_getTransactionByHash", [ev.ledgerTransaction.id])) as { input?: string } | null;
    return tx?.input ?? "";
  })));
  out.push(...(await checkEvmFinality(ev, rpc, urls, blockNumber)));
  return out;
}

async function checkBinding(ev: SettlementLegEvidence, readInput: () => Promise<string>): Promise<Finding[]> {
  const binding = ev.referenceBinding;
  if (!binding || binding.method === "OFFL" || binding.method === "LREF") {
    return [{ rule: "SLE-053", level: "info", message: `reference binding is ${binding?.method ?? "absent"}, so the ledger transaction was not expected to carry the UETR` }];
  }
  const input = (await readInput()).toLowerCase().replace(/^0x/, "");
  const value = binding.value ?? ev.instruction.uetr ?? "";
  if (binding.method === "CDSF" || binding.method === "MEMO") {
    const needle = bytesToHex(utf8ToBytes(value));
    const found = binding.method === "CDSF" ? input.endsWith(needle) : input.includes(needle);
    return [{ rule: "SLE-053", level: found ? "pass" : "error", message: found ? `${binding.method} reference found in the transaction data` : `${binding.method} reference ${value} was not found in the transaction data` }];
  }
  if (binding.method === "ANON") {
    const nonce = bytesToHex(keccak_256(utf8ToBytes(ev.instruction.uetr ?? "")));
    const found = input.includes(nonce);
    return [{ rule: "SLE-053", level: found ? "pass" : "error", message: found ? "authorisation nonce equals keccak256 of the UETR" : "authorisation nonce does not equal keccak256 of the UETR" }];
  }
  return [];
}

async function checkEvmFinality(ev: SettlementLegEvidence, rpc: JsonRpc, urls: string[], blockNumber: number): Promise<Finding[]> {
  const out: Finding[] = [];
  const basis = ev.finality.basis ?? [];
  const head = Number(await call(rpc, urls, "eth_blockNumber", []));
  const confirmations = head - blockNumber + 1;
  if (ev.finality.confirmations !== undefined && confirmations < ev.finality.confirmations) {
    out.push({ rule: "SLE-054", level: "warning", message: `record says ${ev.finality.confirmations} confirmations; the chain now shows ${confirmations}` });
  }
  if (basis.includes("PRBL") && ev.finality.status === "FINL") {
    const need = ev.finality.requiredConfirmations ?? 0;
    out.push({
      rule: "SLE-054",
      level: confirmations >= need ? "pass" : "error",
      message: confirmations >= need ? `${confirmations} confirmations meets the stated policy of ${need}` : `${confirmations} confirmations is below the stated policy of ${need}`,
    });
  }
  if (basis.includes("DTRM")) {
    const fin = (await call(rpc, urls, "eth_getBlockByNumber", ["finalized", false])) as { number?: string } | null;
    const finalized = fin?.number !== undefined ? Number(fin.number) : undefined;
    const met = finalized !== undefined && blockNumber <= finalized;
    const claim = ev.finality.status === "FINL";
    out.push({
      rule: "SLE-054",
      level: met ? "pass" : claim ? "error" : "info",
      message: met
        ? `block ${blockNumber} is within the finalized head ${finalized} (${CHAIN_NAMES[ev.ledger.chainId ?? ""] ?? ev.ledger.chainId})`
        : `block ${blockNumber} is not within the finalized head ${finalized ?? "unknown"}. Deterministic finality is not met.`,
    });
  }
  if (basis.includes("LAYR")) {
    out.push({ rule: "SLE-054", level: "info", message: "layered finality was not checked. Only this ledger's transaction was read." });
  }
  if (basis.includes("LGDS") || basis.includes("OPAT") || basis.includes("RULE") || basis.includes("BOOK")) {
    out.push({ rule: "SLE-054", level: "info", message: "a legal, contractual or attested basis cannot be confirmed from a public ledger. The transfer itself was what the chain check covered." });
  }
  return out;
}

interface SolanaTx {
  meta?: {
    err?: unknown;
    preTokenBalances?: SolanaBalance[];
    postTokenBalances?: SolanaBalance[];
  } | null;
  transaction?: { message?: { instructions?: SolanaIx[] } };
  slot?: number;
}

interface SolanaBalance {
  mint?: string;
  owner?: string;
  uiTokenAmount?: { amount?: string; decimals?: number };
}

interface SolanaIx {
  program?: string;
  parsed?: unknown;
}

async function verifySolana(ev: SettlementLegEvidence, rpc: JsonRpc, urls: string[]): Promise<Finding[]> {
  const out: Finding[] = [];
  const sig = ev.ledgerTransaction.id;
  const opts = { encoding: "jsonParsed", commitment: "finalized", maxSupportedTransactionVersion: 0 };
  let tx = (await call(rpc, urls, "getTransaction", [sig, opts])) as SolanaTx | null;
  let finalized = tx !== null;
  if (!tx) {
    tx = (await call(rpc, urls, "getTransaction", [sig, { ...opts, commitment: "confirmed" }])) as SolanaTx | null;
    finalized = false;
  }
  if (!tx) {
    out.push({ rule: "SLE-051", level: ev.finality.status === "PEND" ? "warning" : "error", message: `signature ${sig} was not found` });
    return out;
  }
  if (tx.meta?.err) {
    out.push({ rule: "SLE-051", level: ev.finality.status === "RVSD" ? "pass" : "error", message: "the Solana transaction failed" });
    return out;
  }
  out.push({ rule: "SLE-051", level: "pass", message: `transaction found at slot ${tx.slot}${finalized ? ", commitment finalized" : ", commitment confirmed only"}` });

  const mint = ev.asset.tokenId ? tokenAddress(ev.asset.tokenId) : "";
  const decimals = ev.asset.decimals ?? lookupAsset(ev.asset.tokenId ?? "")?.decimals ?? 6;
  const wanted = toUnits(ev.tokenQuantity ?? ev.amount.value, decimals);
  const deltas = new Map<string, bigint>();
  const add = (rows: SolanaBalance[] | undefined, sign: bigint) => {
    for (const row of rows ?? []) {
      if (row.mint !== mint || !row.owner) continue;
      const amount = BigInt(row.uiTokenAmount?.amount ?? "0");
      deltas.set(row.owner, (deltas.get(row.owner) ?? 0n) + sign * amount);
    }
  };
  add(tx.meta?.preTokenBalances, -1n);
  add(tx.meta?.postTokenBalances, 1n);
  const receiverDelta = ev.receiver ? deltas.get(ev.receiver.address) : [...deltas.values()].find((d) => d === wanted);
  const senderOk = !ev.sender || deltas.get(ev.sender.address) === -wanted;
  if (receiverDelta === wanted && senderOk) {
    out.push({ rule: "SLE-052", level: "pass", message: `token balance change of ${fromUnits(wanted, decimals)} ${ev.amount.currency} matches this transaction` });
  } else {
    out.push({ rule: "SLE-052", level: "error", message: `expected ${fromUnits(wanted, decimals)} of ${mint} to ${ev.receiver?.address ?? "a receiver"}; the balance change does not match` });
  }

  const binding = ev.referenceBinding;
  if (binding && (binding.method === "MEMO" || binding.method === "CDSF")) {
    const needle = binding.value ?? "";
    const memo = (tx.transaction?.message?.instructions ?? []).some((ix) => ix.program === "spl-memo" && JSON.stringify(ix.parsed ?? "").includes(needle));
    out.push({ rule: "SLE-053", level: memo ? "pass" : "error", message: memo ? "memo carries the payment reference" : "memo does not carry the payment reference" });
  } else {
    out.push({ rule: "SLE-053", level: "info", message: `reference binding is ${binding?.method ?? "absent"}` });
  }

  const wantsFinal = ev.finality.status === "FINL" && (ev.finality.basis.includes("DTRM") || ev.finality.basis.includes("PRBL"));
  if (wantsFinal) {
    out.push({
      rule: "SLE-054",
      level: finalized ? "pass" : "error",
      message: finalized ? "the transaction is in a finalized slot" : "the transaction is not finalized, so a FINL claim on DTRM or PRBL is not met",
    });
  }
  return out;
}

interface TronLog {
  address?: string;
  topics?: string[];
  data?: string;
}

interface TronTxInfo {
  id?: string;
  blockNumber?: number;
  receipt?: { result?: string };
  log?: TronLog[];
}

function tronTopicHex(topic: string): string {
  return topic.replace(/^0x/, "").toLowerCase();
}

/**
 * One Tron transaction, read from a full node (wallet/gettransactioninfobyid).
 * Deterministic finality is the same transaction on the solidity node, which
 * only serves blocks 19 super representatives have confirmed.
 */
async function verifyTron(ev: SettlementLegEvidence, rpc: JsonRpc, urls: string[]): Promise<Finding[]> {
  const out: Finding[] = [];
  const txid = ev.ledgerTransaction.id.replace(/^0x/, "");
  const info = (await call(rpc, urls, "wallet/gettransactioninfobyid", [{ value: txid }])) as TronTxInfo | null;
  if (!info?.id) {
    const level = ev.finality.status === "PEND" ? "warning" : "error";
    out.push({ rule: "SLE-051", level, message: `no Tron receipt for ${txid}` });
    return out;
  }
  const succeeded = info.receipt?.result === "SUCCESS";
  if (!succeeded) {
    out.push({
      rule: "SLE-051",
      level: ev.finality.status === "RVSD" ? "pass" : "error",
      message: ev.finality.status === "RVSD" ? "the transaction failed, which agrees with finality RVSD" : `the transaction result is ${info.receipt?.result ?? "missing"}, so it did not settle the leg`,
    });
    return out;
  }
  out.push({ rule: "SLE-051", level: "pass", message: `receipt found in block ${info.blockNumber} and the transaction succeeded` });
  if (ev.ledgerTransaction.blockNumber !== undefined && info.blockNumber !== undefined && ev.ledgerTransaction.blockNumber !== info.blockNumber) {
    out.push({ rule: "SLE-051", level: "error", message: `record says block ${ev.ledgerTransaction.blockNumber}; the receipt is in block ${info.blockNumber}` });
  }

  const tokenHex = tronAddressHex20(ev.asset.tokenId ? tokenAddress(ev.asset.tokenId) : "");
  const logs = info.log ?? [];
  let indexed = logs.map((log, index) => ({ log, index }));
  if (ev.ledgerTransaction.eventIndex !== undefined) {
    const one = indexed.find((l) => l.index === ev.ledgerTransaction.eventIndex);
    if (!one) {
      out.push({ rule: "SLE-052", level: "error", message: `eventIndex ${ev.ledgerTransaction.eventIndex} is outside the ${logs.length} logs of this transaction` });
      return out;
    }
    indexed = [one];
  }
  const transfers = indexed.filter((l) => {
    const addr = (l.log.address ?? "").replace(/^0x/, "").toLowerCase();
    const topic0 = tronTopicHex(l.log.topics?.[0] ?? "");
    return addr === tokenHex && topic0 === TRANSFER_TOPIC.slice(2) && (l.log.topics?.length ?? 0) >= 3;
  });
  if (transfers.length === 0) {
    out.push({ rule: "SLE-052", level: "error", message: `no ${ev.asset.symbol ?? "token"} transfer of ${tokenHex} in this transaction` });
    return out;
  }
  const decimals = ev.asset.decimals ?? lookupAsset(ev.asset.tokenId ?? "")?.decimals;
  if (decimals === undefined) {
    out.push({ rule: "SLE-052", level: "error", message: "asset decimals are unknown, so the on-chain amount cannot be compared" });
    return out;
  }
  const wanted = toUnits(ev.tokenQuantity ?? ev.amount.value, decimals);
  const asBase58 = (topic: string) => tronBase58Address(tronTopicHex(topic).slice(-40));
  const hit = transfers.find((l) => {
    const data = (l.log.data ?? "").replace(/^0x/, "");
    if (!data) return false;
    const value = BigInt(`0x${data}`);
    if (value !== wanted) return false;
    if (ev.receiver && !sameAddress(ev.ledger.chainId, asBase58(l.log.topics?.[2] ?? ""), ev.receiver.address)) return false;
    if (ev.sender && !sameAddress(ev.ledger.chainId, asBase58(l.log.topics?.[1] ?? ""), ev.sender.address)) return false;
    return true;
  });
  if (!hit) {
    const seen = transfers.map((l) => `${fromUnits(BigInt(`0x${(l.log.data ?? "0").replace(/^0x/, "")}`), decimals)} to ${asBase58(l.log.topics?.[2] ?? "")}`).join("; ");
    out.push({ rule: "SLE-052", level: "error", message: `no transfer of ${fromUnits(wanted, decimals)} to ${ev.receiver?.address ?? "the stated receiver"}. This transaction has: ${seen}` });
  } else {
    out.push({
      rule: "SLE-052",
      level: "pass",
      message: `transfer of ${fromUnits(wanted, decimals)} ${ev.amount.currency} to ${asBase58(hit.log.topics?.[2] ?? "")} matches (log ${hit.index} of this transaction)`,
    });
  }

  out.push(...(await checkBinding(ev, async () => {
    const tx = (await call(rpc, urls, "wallet/gettransactionbyid", [{ value: txid }])) as {
      raw_data?: { contract?: { parameter?: { value?: { data?: string } } }[] };
    } | null;
    return tx?.raw_data?.contract?.[0]?.parameter?.value?.data ?? "";
  })));

  const basis = ev.finality.basis ?? [];
  const headBody = (await call(rpc, urls, "wallet/getnowblock", [{}])) as { block_header?: { raw_data?: { number?: number } } } | null;
  const head = headBody?.block_header?.raw_data?.number;
  const blockNumber = info.blockNumber ?? 0;
  if (head !== undefined) {
    const confirmations = head - blockNumber + 1;
    if (ev.finality.confirmations !== undefined && confirmations < ev.finality.confirmations) {
      out.push({ rule: "SLE-054", level: "warning", message: `record says ${ev.finality.confirmations} confirmations; the chain now shows ${confirmations}` });
    }
    if (basis.includes("PRBL") && ev.finality.status === "FINL") {
      const need = ev.finality.requiredConfirmations ?? 0;
      out.push({
        rule: "SLE-054",
        level: confirmations >= need ? "pass" : "error",
        message: confirmations >= need ? `${confirmations} confirmations meets the stated policy of ${need}` : `${confirmations} confirmations is below the stated policy of ${need}`,
      });
    }
  }
  if (basis.includes("DTRM")) {
    const solid = (await call(rpc, urls, "walletsolidity/gettransactioninfobyid", [{ value: txid }])) as TronTxInfo | null;
    const met = solid?.id === txid;
    const claim = ev.finality.status === "FINL";
    out.push({
      rule: "SLE-054",
      level: met ? "pass" : claim ? "error" : "info",
      message: met ? `transaction is on the solidity node (block ${solid?.blockNumber})` : "transaction is not on the solidity node. Deterministic finality is not met.",
    });
  }
  return out;
}
