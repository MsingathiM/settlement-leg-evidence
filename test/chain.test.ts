import { readFileSync } from "node:fs";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { describe, expect, it } from "vitest";
import { JsonRpc, verifyOnChain } from "../src/chain.js";
import { tronBase58Address } from "../src/formats.js";
import { SettlementLegEvidence } from "../src/model.js";

const USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
const FROM = "0xe4486b9013f078c4193a4be2ab4aa650476b83a1";
const TO = "0x05ff6964d21e5dae3b1010d5ae0465b3c450f381";
const BLOCK = 26612988;

function usdc(): SettlementLegEvidence {
  return structuredClone(JSON.parse(readFileSync("examples/usdc-ethereum/evidence.json", "utf8")));
}

function topic(address: string): string {
  return "0x" + address.slice(2).toLowerCase().padStart(64, "0");
}

function transfer(value: bigint, to = TO) {
  return {
    address: USDC,
    topics: ["0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", topic(FROM), topic(to)],
    data: "0x" + value.toString(16).padStart(64, "0"),
  };
}

function rpc(handlers: Record<string, (params: unknown[]) => unknown>): JsonRpc & { methods: string[] } {
  const methods: string[] = [];
  return {
    methods,
    async request(_url, method, params) {
      methods.push(method);
      const handler = handlers[method];
      if (!handler) throw new Error(`unexpected method ${method}`);
      return handler(params);
    },
  };
}

describe("single-transaction check", () => {
  it("matches amount and recipient on one receipt and does not scan logs", async () => {
    const endpoint = rpc({
      eth_getTransactionReceipt: () => ({
        status: "0x1",
        blockNumber: "0x" + BLOCK.toString(16),
        blockHash: "0xaf2abe479f9624568f18a7d667719e081888d1e9d42213fdd9f77dde703bdd2f",
        logs: [transfer(499_000_000n), { address: "0xee39678386f5bfc68df2c65656ec8e23f60063b5", topics: ["0xabc"], data: "0x1" }],
      }),
      eth_blockNumber: () => "0x" + (BLOCK + 20).toString(16),
    });
    const findings = await verifyOnChain(usdc(), endpoint);
    expect(findings.filter((f) => f.level === "error")).toEqual([]);
    expect(findings.some((f) => f.rule === "SLE-052" && f.level === "pass")).toBe(true);
    expect(endpoint.methods).not.toContain("eth_getLogs");
    expect(endpoint.methods).not.toContain("getSignaturesForAddress");
  });

  it("fails when the transfer amount differs", async () => {
    const endpoint = rpc({
      eth_getTransactionReceipt: () => ({ status: "0x1", blockNumber: "0x" + BLOCK.toString(16), logs: [transfer(1n)] }),
      eth_blockNumber: () => "0x" + (BLOCK + 20).toString(16),
    });
    const findings = await verifyOnChain(usdc(), endpoint);
    expect(findings.some((f) => f.rule === "SLE-052" && f.level === "error")).toBe(true);
  });

  it("fails a FINL claim when the transaction reverted", async () => {
    const endpoint = rpc({
      eth_getTransactionReceipt: () => ({ status: "0x0", blockNumber: "0x1", logs: [] }),
    });
    const findings = await verifyOnChain(usdc(), endpoint);
    expect(findings.some((f) => f.rule === "SLE-051" && f.level === "error")).toBe(true);
  });

  it("rejects deterministic finality when the block is not finalized", async () => {
    const record = usdc();
    record.finality.basis = ["DTRM"];
    const endpoint = rpc({
      eth_getTransactionReceipt: () => ({ status: "0x1", blockNumber: "0x" + BLOCK.toString(16), logs: [transfer(499_000_000n)] }),
      eth_blockNumber: () => "0x" + (BLOCK + 5).toString(16),
      eth_getBlockByNumber: () => ({ number: "0x" + (BLOCK - 10).toString(16) }),
    });
    const findings = await verifyOnChain(record, endpoint);
    expect(findings.some((f) => f.rule === "SLE-054" && f.level === "error" && f.message.includes("Deterministic finality"))).toBe(true);
  });

  it("checks a calldata reference and an authorisation nonce", async () => {
    const record = usdc();
    const uetr = record.instruction.uetr!;
    record.referenceBinding = { method: "CDSF", value: uetr };
    const suffix = bytesToHex(utf8ToBytes(uetr));
    const endpoint = rpc({
      eth_getTransactionReceipt: () => ({ status: "0x1", blockNumber: "0x10", logs: [transfer(499_000_000n)] }),
      eth_getTransactionByHash: () => ({ input: "0xabcdef" + suffix }),
      eth_blockNumber: () => "0x100",
    });
    expect((await verifyOnChain(record, endpoint)).some((f) => f.rule === "SLE-053" && f.level === "pass")).toBe(true);

    record.referenceBinding = { method: "ANON" };
    const nonce = bytesToHex(keccak_256(utf8ToBytes(uetr)));
    const anon = rpc({
      eth_getTransactionReceipt: () => ({ status: "0x1", blockNumber: "0x10", logs: [transfer(499_000_000n)] }),
      eth_getTransactionByHash: () => ({ input: "0x" + nonce }),
      eth_blockNumber: () => "0x100",
    });
    expect((await verifyOnChain(record, anon)).some((f) => f.rule === "SLE-053" && f.level === "pass")).toBe(true);
  });

  it("matches one Solana token balance change and its memo", async () => {
    const record = structuredClone(JSON.parse(readFileSync("examples/solana-usdc/evidence.json", "utf8"))) as SettlementLegEvidence;
    record.sender = { address: "22222222222222222222222222222222" };
    record.receiver = { address: "33333333333333333333333333333333" };
    record.amount = { value: "25.00", currency: "USD" };
    record.tokenQuantity = "25";
    record.referenceBinding = { method: "MEMO", value: record.instruction.uetr };
    record.finality.basis = ["DTRM"];
    const mint = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
    const endpoint = rpc({
      getTransaction: (params) => {
        const commitment = (params[1] as { commitment: string }).commitment;
        if (commitment !== "finalized") return null;
        return {
          slot: 9,
          meta: {
            err: null,
            preTokenBalances: [{ mint, owner: record.sender!.address, uiTokenAmount: { amount: "25000000", decimals: 6 } }],
            postTokenBalances: [{ mint, owner: record.receiver!.address, uiTokenAmount: { amount: "25000000", decimals: 6 } }],
          },
          transaction: { message: { instructions: [{ program: "spl-memo", parsed: record.instruction.uetr }] } },
        };
      },
    });
    const findings = await verifyOnChain(record, endpoint);
    expect(findings.filter((f) => f.level === "error")).toEqual([]);
    expect(endpoint.methods).toEqual(["getTransaction"]);
  });

  it("matches one Tron TRC-20 transfer and does not scan an account", async () => {
    const from = "bf79220a6ac21f1d3bb5c9a50695485f07f249ff";
    const to = "e20bbd499239ad1512895e74950ad2b9c0d1248a";
    const record = structuredClone(JSON.parse(readFileSync("examples/usdt-tron/evidence.json", "utf8"))) as SettlementLegEvidence;
    const endpoint = rpc({
      "wallet/gettransactioninfobyid": () => ({
        id: record.ledgerTransaction.id,
        blockNumber: 88797352,
        receipt: { result: "SUCCESS" },
        log: [{
          address: "a614f803b6fd780986a42c78ec9c7f77e6ded13c",
          topics: [
            "ddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            from.padStart(64, "0"),
            to.padStart(64, "0"),
          ],
          data: (4703_000_000n).toString(16).padStart(64, "0"),
        }],
      }),
      "wallet/getnowblock": () => ({ block_header: { raw_data: { number: 88797352 + 40 } } }),
    });
    const findings = await verifyOnChain(record, endpoint);
    expect(findings.filter((f) => f.level === "error"), JSON.stringify(findings, null, 2)).toEqual([]);
    expect(findings.some((f) => f.rule === "SLE-052" && f.level === "pass")).toBe(true);
    expect(tronBase58Address("a614f803b6fd780986a42c78ec9c7f77e6ded13c")).toBe("TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t");
    expect(endpoint.methods).not.toContain("eth_getLogs");
    expect(endpoint.methods).not.toContain("getSignaturesForAddress");
    expect(endpoint.methods).toEqual(["wallet/gettransactioninfobyid", "wallet/getnowblock"]);
  });
});
