/**
 * Settlement Leg Evidence (SLE) profile, version sle/0.1.
 * Field names follow SPEC.md section 4. XML tag names are given in SPEC.md.
 */

export const PROFILE_VERSION = "sle/0.1";

export interface Party {
  name?: string;
  lei?: string;
  bic?: string;
}

export interface InstructionReference {
  uetr?: string;
  endToEndId?: string;
  transactionId?: string;
  instructionId?: string;
  messageId?: string;
  messageType?: string;
}

export interface LegInfo {
  sequence?: number;
  role?: string;
}

export interface SettlementInstrument {
  type: string;
  issuer?: Party;
  regulatoryClassification?: string;
}

export interface Ledger {
  chainId?: string;
  dli?: string;
  clearingSystem?: string;
  proprietary?: { id: string; issuer?: string };
  name?: string;
}

export interface Asset {
  dti?: string;
  tokenId?: string;
  symbol?: string;
  referenceCurrency: string;
  decimals?: number;
}

export interface LedgerTransaction {
  id: string;
  type: string;
  eventIndex?: number;
  blockNumber?: number;
  blockHash?: string;
}

export interface LedgerAccount {
  address: string;
  owner?: Party;
}

export interface Amount {
  value: string;
  currency: string;
}

export interface Finality {
  status: string;
  /** Why that status holds. A FINL claim needs at least one. */
  basis: string[];
  /**
   * The party that asserts this status. Required for FINL and PROV.
   * Distinct from evidenceSource (where the data was read) and from
   * attestation.attestor (who attested, when the basis is OPAT).
   */
  asserter?: Party;
  finalityDateTime?: string;
  confirmations?: number;
  requiredConfirmations?: number;
  designatedSystem?: { name: string; authority?: string; reference?: string };
  attestation?: { attestor: Party; reference?: string; dateTime?: string };
  finalSettlementRef?: string;
}

export interface ReferenceBinding {
  method: string;
  value?: string;
}

export interface EvidenceSource {
  type: string;
  provider?: string;
  retrievedAt?: string;
}

export interface SettlementLegEvidence {
  profile: string;
  example?: boolean;
  evidenceId: string;
  createdAt: string;
  instruction: InstructionReference;
  leg?: LegInfo;
  instrument: SettlementInstrument;
  ledger: Ledger;
  asset: Asset;
  ledgerTransaction: LedgerTransaction;
  sender?: LedgerAccount;
  receiver?: LedgerAccount;
  amount: Amount;
  tokenQuantity?: string;
  valueDate: string;
  settlementDateTime: string;
  finality: Finality;
  referenceBinding?: ReferenceBinding;
  evidenceSource: EvidenceSource;
}

export type Level = "error" | "warning" | "info" | "pass";

export interface Finding {
  rule: string;
  level: Level;
  message: string;
}
