import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";

export const UETR_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export const CCY_RE = /^[A-Z]{3}$/;
export const BIC_RE = /^[A-Z0-9]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;
export const LEI_RE = /^[A-Z0-9]{18}[0-9]{2}$/;
/** ISO 24165 DTI / DLI: 8-char base without vowels or Y, first char not 0, plus a check character. */
export const DTI_RE = /^[1-9B-DF-HJ-NP-TV-XZ][0-9B-DF-HJ-NP-TV-XZ]{7}[0-9A-Z]$/;
export const CAIP2_RE = /^[-a-z0-9]{3,8}:[-_a-zA-Z0-9]{1,32}$/;
export const CAIP19_RE = /^[-a-z0-9]{3,8}:[-_a-zA-Z0-9]{1,32}\/[-a-z0-9]{3,8}:[-.%a-zA-Z0-9]{1,128}$/;
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
export const DECIMAL_RE = /^\d{1,18}(\.\d{1,18})?$/;
export const EVM_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
export const EVM_TXHASH_RE = /^0x[0-9a-fA-F]{64}$/;
export const BASE58_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const BASE58_SIGNATURE_RE = /^[1-9A-HJ-NP-Za-km-z]{64,88}$/;
/** Tron addresses are 34-character base58check strings and start with T. */
export const TRON_ADDRESS_RE = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
/** Tron transaction ids are 32 bytes of hex, without a 0x prefix. */
export const TRON_TXHASH_RE = /^[0-9a-fA-F]{64}$/;

export const SOLANA_MAINNET = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";
/** Decimal chain id from eth_chainId 0x2b6653dc. CAIP-2 draft: namespaces.chainagnostic.org/tron/caip2 */
export const TRON_MAINNET = "tron:728126428";

/** ISO 17442 LEI check digits (ISO 7064 MOD 97-10). */
export function isValidLei(lei: string): boolean {
  if (!LEI_RE.test(lei)) return false;
  return mod97(toDigits(lei)) === 1;
}

export function leiCheckDigits(base18: string): string {
  const rem = mod97(toDigits(base18 + "00"));
  return String(98 - rem).padStart(2, "0");
}

function toDigits(s: string): string {
  let out = "";
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    out += c >= 65 && c <= 90 ? String(c - 55) : ch;
  }
  return out;
}

function mod97(digits: string): number {
  let rem = 0;
  for (const d of digits) rem = (rem * 10 + Number(d)) % 97;
  return rem;
}

export function isValidDate(s: string): boolean {
  if (!ISO_DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}

export function isValidDateTime(s: string): boolean {
  return ISO_DATETIME_RE.test(s) && !Number.isNaN(Date.parse(s));
}

export function fractionDigits(value: string): number {
  const i = value.indexOf(".");
  return i < 0 ? 0 : value.length - i - 1;
}

/** Converts a decimal string to integer base units. Throws if it has more fraction digits than `decimals`. */
export function toUnits(value: string, decimals: number): bigint {
  if (!DECIMAL_RE.test(value)) throw new Error(`not a decimal: ${value}`);
  const [whole, frac = ""] = value.split(".");
  const trimmed = frac.replace(/0+$/, "");
  if (trimmed.length > decimals) throw new Error(`${value} has more than ${decimals} fraction digits`);
  return BigInt(whole! + frac.padEnd(decimals, "0").slice(0, decimals));
}

export function fromUnits(units: bigint, decimals: number): string {
  const neg = units < 0n;
  const s = (neg ? -units : units).toString().padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals);
  const frac = s.slice(s.length - decimals).replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""}`;
}

export function decimalEquals(a: string, b: string): boolean {
  try {
    return toUnits(a, 18) === toUnits(b, 18);
  } catch {
    return false;
  }
}

export function chainNamespace(chainId: string | undefined): string | undefined {
  return chainId?.split(":")[0];
}

export function isTxHashForLedger(chainId: string | undefined, id: string): boolean | undefined {
  const ns = chainNamespace(chainId);
  if (ns === "eip155") return EVM_TXHASH_RE.test(id);
  if (ns === "solana") return BASE58_SIGNATURE_RE.test(id);
  if (ns === "tron") return TRON_TXHASH_RE.test(id);
  return undefined;
}

export function isAddressForLedger(chainId: string | undefined, address: string): boolean | undefined {
  const ns = chainNamespace(chainId);
  if (ns === "eip155") return EVM_ADDRESS_RE.test(address);
  if (ns === "solana") return BASE58_ADDRESS_RE.test(address);
  if (ns === "tron") return TRON_ADDRESS_RE.test(address);
  return undefined;
}

export function sameAddress(chainId: string | undefined, a: string, b: string): boolean {
  const ns = chainNamespace(chainId);
  if (ns === "eip155") return a.toLowerCase() === b.toLowerCase();
  if (ns === "tron") {
    try {
      return tronAddressHex20(a) === tronAddressHex20(b);
    } catch {
      return false;
    }
  }
  return a === b;
}

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** Base58check address (0x41 || 20-byte account). Accepts a 20-byte hex body or a 21-byte hex address. */
export function tronBase58Address(hex: string): string {
  const body = hex.replace(/^0x/, "").toLowerCase();
  const payload = hexToBytes(body.length === 40 ? `41${body}` : body);
  if (payload.length !== 21 || payload[0] !== 0x41) throw new Error("not a Tron address");
  const check = sha256(sha256(payload)).subarray(0, 4);
  const full = new Uint8Array(25);
  full.set(payload);
  full.set(check, 21);
  return base58Encode(full);
}

/** 20-byte account hex, without 0x, from a base58 Tron address or from hex. */
export function tronAddressHex20(address: string): string {
  const bare = address.replace(/^0x/, "");
  if (/^[0-9a-fA-F]{40}$/.test(bare)) return bare.toLowerCase();
  if (/^[0-9a-fA-F]{42}$/i.test(bare) && bare.toLowerCase().startsWith("41")) return bare.slice(2).toLowerCase();
  const raw = base58Decode(address);
  if (raw.length !== 25) throw new Error("not a Tron address");
  const payload = raw.subarray(0, 21);
  const expected = sha256(sha256(payload)).subarray(0, 4);
  for (let i = 0; i < 4; i++) if (expected[i] !== raw[21 + i]) throw new Error("Tron address checksum failed");
  if (payload[0] !== 0x41) throw new Error("not a Tron address");
  return bytesToHex(payload.subarray(1));
}

function base58Encode(bytes: Uint8Array): string {
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  const digits: number[] = [0];
  for (let i = zeros; i < bytes.length; i++) {
    let carry = bytes[i]!;
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j]! << 8;
      digits[j] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }
  let out = "1".repeat(zeros);
  for (let i = digits.length - 1; i >= 0; i--) out += BASE58_ALPHABET[digits[i]!]!;
  return out;
}

function base58Decode(value: string): Uint8Array {
  let zeros = 0;
  while (zeros < value.length && value[zeros] === "1") zeros++;
  const bytes: number[] = [0];
  for (let i = zeros; i < value.length; i++) {
    const val = BASE58_ALPHABET.indexOf(value[i]!);
    if (val < 0) throw new Error("not base58");
    let carry = val;
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j]! * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  const out = new Uint8Array(zeros + bytes.length);
  for (let i = 0; i < bytes.length; i++) out[out.length - 1 - i] = bytes[i]!;
  return out;
}
