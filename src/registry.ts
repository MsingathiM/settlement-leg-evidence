import { SOLANA_MAINNET, TRON_MAINNET } from "./formats.js";

export interface KnownAsset {
  tokenId: string;
  chainId: string;
  address: string;
  symbol: string;
  referenceCurrency: string;
  decimals: number;
  issuerName: string;
  /** Issuer page that publishes this contract or mint. Checked 12 Dec 2026. */
  source: string;
}

export type ChainFamily = "eip155" | "solana" | "tron";

export interface SupportedChain {
  chainId: string;
  name: string;
  /** Which single-transaction reader in chain.ts applies. A new family needs a new reader. */
  family: ChainFamily;
  endpoints: readonly string[];
  envName: string;
}

/**
 * Addresses below are copied from the issuers' own pages on 12 Dec 2026.
 * Those pages do not state decimals. Each decimals value was read from the
 * token the same day: ERC-20 decimals() on Ethereum, or the mint account on
 * Solana. All of these are 6.
 *
 * Circle USDC: https://developers.circle.com/stablecoins/usdc-contract-addresses
 * Circle EURC: https://developers.circle.com/stablecoins/eurc-contract-addresses
 * Tether USD₮: https://tether.to/en/supported-protocols/
 *   Ethereum is the contract in https://etherscan.io/token/0xdac17f958d2ee523a2206206994597c13d831ec7
 *   Tron is https://tronscan.org/#/token20/TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t
 *   Solana is https://explorer.solana.com/address/Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB
 * PayPal USD, which PayPal says is issued by Paxos:
 *   https://www.paypal.com/us/cshelp/article/what-is-paypal-usd-pyusd-help1005
 */
const CIRCLE_USDC = "https://developers.circle.com/stablecoins/usdc-contract-addresses";
const CIRCLE_EURC = "https://developers.circle.com/stablecoins/eurc-contract-addresses";
const TETHER = "https://tether.to/en/supported-protocols/";
const PAYPAL = "https://www.paypal.com/us/cshelp/article/what-is-paypal-usd-pyusd-help1005";

const ASSETS: KnownAsset[] = [
  erc20("eip155:1", "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", "USDC", "USD", "Circle", CIRCLE_USDC),
  erc20("eip155:1", "0x1aBaEA1f7C830bD89Acc67eC4af516284b1bC33c", "EURC", "EUR", "Circle", CIRCLE_EURC),
  erc20("eip155:1", "0xdAC17F958D2ee523a2206206994597C13D831ec7", "USDT", "USD", "Tether", TETHER),
  erc20("eip155:1", "0x6c3ea9036406852006290770BEdFcAbA0e23A0e8", "PYUSD", "USD", "Paxos", PAYPAL),
  erc20("eip155:8453", "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "USDC", "USD", "Circle", CIRCLE_USDC),
  erc20("eip155:8453", "0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42", "EURC", "EUR", "Circle", CIRCLE_EURC),
  spl("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "USDC", "USD", "Circle", CIRCLE_USDC),
  spl("HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr", "EURC", "EUR", "Circle", CIRCLE_EURC),
  spl("Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", "USDT", "USD", "Tether", TETHER),
  spl("2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", "PYUSD", "USD", "Paxos", PAYPAL),
  trc20("TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", "USDT", "USD", "Tether", TETHER),
];

function erc20(chainId: string, address: string, symbol: string, ccy: string, issuerName: string, source: string): KnownAsset {
  return { tokenId: `${chainId}/erc20:${address}`, chainId, address, symbol, referenceCurrency: ccy, decimals: 6, issuerName, source };
}

function spl(mint: string, symbol: string, ccy: string, issuerName: string, source: string): KnownAsset {
  return { tokenId: `${SOLANA_MAINNET}/token:${mint}`, chainId: SOLANA_MAINNET, address: mint, symbol, referenceCurrency: ccy, decimals: 6, issuerName, source };
}

function trc20(address: string, symbol: string, ccy: string, issuerName: string, source: string): KnownAsset {
  return { tokenId: `${TRON_MAINNET}/trc20:${address}`, chainId: TRON_MAINNET, address, symbol, referenceCurrency: ccy, decimals: 6, issuerName, source };
}

/**
 * Chains the checker can read with a keyless public endpoint.
 * Another eip155, solana or tron chain works too, if the caller passes --rpc.
 * Another asset works if the evidence record gives a CAIP-19 id and the decimals.
 */
export const SUPPORTED_CHAINS: readonly SupportedChain[] = [
  {
    chainId: "eip155:1",
    name: "Ethereum mainnet",
    family: "eip155",
    endpoints: ["https://ethereum-rpc.publicnode.com"],
    envName: "SLE_RPC_ETHEREUM",
  },
  {
    chainId: "eip155:8453",
    name: "Base mainnet",
    family: "eip155",
    endpoints: ["https://mainnet.base.org", "https://base-rpc.publicnode.com"],
    envName: "SLE_RPC_BASE",
  },
  {
    chainId: SOLANA_MAINNET,
    name: "Solana mainnet",
    family: "solana",
    endpoints: ["https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com"],
    envName: "SLE_RPC_SOLANA",
  },
  {
    chainId: TRON_MAINNET,
    name: "Tron mainnet",
    family: "tron",
    endpoints: ["https://api.trongrid.io", "https://tron-rpc.publicnode.com"],
    envName: "SLE_RPC_TRON",
  },
];

export function lookupAsset(tokenId: string): KnownAsset | undefined {
  const norm = normaliseTokenId(tokenId);
  return ASSETS.find((a) => normaliseTokenId(a.tokenId) === norm);
}

export function knownAssets(): readonly KnownAsset[] {
  return ASSETS;
}

export function chainById(chainId: string | undefined): SupportedChain | undefined {
  return SUPPORTED_CHAINS.find((c) => c.chainId === chainId);
}

/** Family for a built-in chain, or for any other eip155, solana or tron id. */
export function chainFamily(chainId: string | undefined): ChainFamily | undefined {
  const known = chainById(chainId);
  if (known) return known.family;
  const ns = chainId?.split(":")[0];
  if (ns === "eip155" || ns === "solana" || ns === "tron") return ns;
  return undefined;
}

/** EVM addresses are case-insensitive. Solana and Tron base58 are not. */
export function normaliseTokenId(tokenId: string): string {
  return tokenId.startsWith("eip155:") ? tokenId.toLowerCase() : tokenId;
}

export function tokenAddress(tokenId: string): string {
  const i = tokenId.lastIndexOf(":");
  return tokenId.slice(i + 1);
}

/** Public, keyless endpoints. Override with --rpc <chainId>=<url> or SLE_RPC_<NAME>. */
export const DEFAULT_RPC: Record<string, string[]> = Object.fromEntries(SUPPORTED_CHAINS.map((c) => [c.chainId, [...c.endpoints]]));

export const CHAIN_NAMES: Record<string, string> = Object.fromEntries(SUPPORTED_CHAINS.map((c) => [c.chainId, c.name]));

export const ENV_NAMES: Record<string, string> = Object.fromEntries(SUPPORTED_CHAINS.map((c) => [c.chainId, c.envName]));
