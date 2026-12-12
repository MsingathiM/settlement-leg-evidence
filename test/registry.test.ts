import { describe, expect, it } from "vitest";
import { knownAssets, lookupAsset } from "../src/registry.js";

const EXPECTED: [string, string, string][] = [
  ["eip155:1", "USDC", "circle.com"],
  ["eip155:1", "EURC", "circle.com"],
  ["eip155:1", "USDT", "tether.to"],
  ["eip155:1", "PYUSD", "paypal.com"],
  ["eip155:8453", "USDC", "circle.com"],
  ["eip155:8453", "EURC", "circle.com"],
  ["solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", "USDC", "circle.com"],
  ["solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", "EURC", "circle.com"],
  ["solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", "USDT", "tether.to"],
  ["solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", "PYUSD", "paypal.com"],
  ["tron:728126428", "USDT", "tether.to"],
];

describe("asset registry", () => {
  it("lists the issuer-published contracts, each with 6 decimals", () => {
    for (const [chainId, symbol, host] of EXPECTED) {
      const asset = knownAssets().find((a) => a.chainId === chainId && a.symbol === symbol);
      expect(asset, `${symbol} on ${chainId}`).toBeDefined();
      expect(asset!.decimals).toBe(6);
      expect(asset!.source).toContain(host);
    }
    expect(knownAssets()).toHaveLength(EXPECTED.length);
  });

  it("matches an EVM token id without regard to checksum case", () => {
    const asset = lookupAsset("eip155:1/erc20:0xdac17f958d2ee523a2206206994597c13d831ec7");
    expect(asset?.symbol).toBe("USDT");
    expect(asset?.issuerName).toBe("Tether");
  });
});
