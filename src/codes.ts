/**
 * Code lists proposed by the profile. These are NOT registered ISO 20022
 * external code sets; SPEC.md section 6 proposes them for registration.
 */

export const INSTRUMENT_TYPES = {
  RTGS: "Central bank money held in a conventional RTGS account (e.g. T2, Fedwire Funds)",
  CBTK: "Tokenised central bank money (e.g. Pontes cash token, wholesale CBDC)",
  TDEP: "Tokenised commercial bank deposit (e.g. JPM Coin / Kinexys, Citi Token Services, HSBC Tokenised Deposit Service)",
  STBC: "Stablecoin / e-money token redeemable at par by an issuer (e.g. EURC, USDC, EURqi)",
  COBM: "Commercial bank money in a conventional account (book transfer, correspondent account)",
  OTHR: "Other settlement instrument, described bilaterally",
} as const;

export const FINALITY_STATUSES = {
  FINL: "Final: irrevocable and unconditional on the stated basis",
  PROV: "Provisional: recorded on the ledger but final settlement happens elsewhere or later",
  PEND: "Pending: submitted but not yet recorded with the required certainty",
  RVSD: "Reversed or failed: the ledger transaction failed, was reverted or was dropped",
  UNKN: "Unknown: the reporting party cannot determine finality",
} as const;

export const FINALITY_BASES = {
  LGDS: "Legal finality of a designated or recognised system (e.g. EU Settlement Finality Directive designation, US Regulation J)",
  DTRM: "Deterministic consensus finality of the ledger (e.g. finalised checkpoint, BFT commit)",
  PRBL: "Probabilistic finality: a stated number of confirmations under a stated policy",
  LAYR: "Layered finality: inherited from an underlying ledger (e.g. L2 batch finalised on L1)",
  OPAT: "Attestation by the ledger operator or the instrument issuer",
  BOOK: "Book entry by the account servicer on its own books",
  RULE: "Contractual finality under a scheme rulebook or bilateral agreement",
} as const;

export const REFERENCE_BINDING_METHODS = {
  MEMO: "On-ledger memo field carries the UETR or EndToEndId (e.g. Solana Memo program)",
  CDSF: "Transaction call data ends with the UTF-8 bytes of the UETR or EndToEndId",
  ANON: "Authorisation nonce equals keccak256(UTF-8 UETR) (e.g. ERC-3009 transferWithAuthorization)",
  LREF: "Ledger-native reference field set by the operator (e.g. RTGS or DLT platform reference)",
  OFFL: "Off-ledger only: this evidence record is the only link between instruction and transaction",
} as const;

export const EVIDENCE_SOURCE_TYPES = {
  NODE: "Read from a ledger node or RPC endpoint",
  XPLR: "Read from a public block explorer",
  OPER: "Report or API of the ledger or system operator",
  ISSR: "Statement of the instrument issuer",
  ACSV: "Statement of the account servicer (e.g. camt.053/054)",
  SELF: "Self-declared by the reporting party, not independently sourced",
} as const;

export const LEG_ROLES = {
  IBST: "Interbank settlement leg",
  FUND: "Funding or on-ramp leg (fiat to instrument)",
  REDM: "Redemption or off-ramp leg (instrument to fiat)",
  CUST: "Customer leg",
} as const;

export const LEDGER_TX_TYPES = {
  TXHS: "Ledger transaction hash or signature",
  SREF: "System settlement reference (e.g. RTGS or platform reference)",
} as const;

export const TOKEN_INSTRUMENTS = new Set(["CBTK", "TDEP", "STBC"]);
