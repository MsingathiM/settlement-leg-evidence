import {
  EVIDENCE_SOURCE_TYPES,
  FINALITY_BASES,
  FINALITY_STATUSES,
  INSTRUMENT_TYPES,
  LEDGER_TX_TYPES,
  LEG_ROLES,
  REFERENCE_BINDING_METHODS,
  TOKEN_INSTRUMENTS,
} from "./codes.js";
import {
  BIC_RE,
  CAIP19_RE,
  CAIP2_RE,
  CCY_RE,
  DECIMAL_RE,
  DTI_RE,
  UETR_RE,
  decimalEquals,
  fractionDigits,
  isAddressForLedger,
  isTxHashForLedger,
  isValidDate,
  isValidDateTime,
  isValidLei,
} from "./formats.js";
import { lookupAsset } from "./registry.js";
import { Finding, PROFILE_VERSION, Party, SettlementLegEvidence } from "./model.js";

export interface ProfileOptions {
  now?: Date;
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0;

class Collector {
  findings: Finding[] = [];
  error(rule: string, message: string) {
    this.findings.push({ rule, level: "error", message });
  }
  warn(rule: string, message: string) {
    this.findings.push({ rule, level: "warning", message });
  }
  info(rule: string, message: string) {
    this.findings.push({ rule, level: "info", message });
  }
  pass(rule: string, message: string) {
    this.findings.push({ rule, level: "pass", message });
  }
  hasErrors(rule?: string) {
    return this.findings.some((f) => f.level === "error" && (!rule || f.rule === rule));
  }
}

function checkCode(c: Collector, rule: string, label: string, value: unknown, list: Record<string, string>) {
  if (!isStr(value)) {
    c.error(rule, `${label} is missing`);
    return false;
  }
  if (!(value in list)) {
    c.error(rule, `${label} "${value}" is not one of ${Object.keys(list).join(", ")}`);
    return false;
  }
  return true;
}

function checkParty(c: Collector, label: string, p: unknown) {
  if (p === undefined) return;
  if (!isObj(p)) {
    c.error("SLE-020", `${label} must be an object with name, lei and/or bic`);
    return;
  }
  const party = p as Party;
  if (!party.name && !party.lei && !party.bic) c.error("SLE-020", `${label} needs at least one of name, lei, bic`);
  if (party.lei !== undefined && !isValidLei(party.lei)) {
    c.error("SLE-020", `${label}.lei "${party.lei}" fails the ISO 17442 format or check digits`);
  }
  if (party.bic !== undefined && !BIC_RE.test(party.bic)) c.error("SLE-020", `${label}.bic "${party.bic}" is not a valid BIC`);
}

export function validateProfile(input: unknown, opts: ProfileOptions = {}): Finding[] {
  const c = new Collector();
  if (!isObj(input)) {
    c.error("SLE-001", "evidence record must be a JSON object");
    return c.findings;
  }
  const e = input as unknown as SettlementLegEvidence;

  if (e.profile !== PROFILE_VERSION) c.error("SLE-001", `profile must be "${PROFILE_VERSION}" (got ${JSON.stringify(e.profile)})`);
  if (e.example === true) c.info("SLE-001", "record is marked example: true and is not a production record");

  const required: (keyof SettlementLegEvidence)[] = [
    "evidenceId",
    "createdAt",
    "instruction",
    "instrument",
    "ledger",
    "asset",
    "ledgerTransaction",
    "amount",
    "valueDate",
    "settlementDateTime",
    "finality",
    "evidenceSource",
  ];
  const missing = required.filter((k) => e[k] === undefined || e[k] === null || e[k] === "");
  if (missing.length) {
    c.error("SLE-002", `missing required field(s): ${missing.join(", ")}`);
    return c.findings;
  }
  if (!isStr(e.evidenceId) || e.evidenceId.length > 35) c.error("SLE-002", "evidenceId must be 1-35 characters");
  for (const k of ["instruction", "instrument", "ledger", "asset", "ledgerTransaction", "amount", "finality", "evidenceSource"] as const) {
    if (!isObj(e[k])) {
      c.error("SLE-002", `${k} must be an object`);
      return c.findings;
    }
  }

  // SLE-003..005 instruction reference
  const ins = e.instruction;
  if (!ins.uetr && !ins.endToEndId) c.error("SLE-003", "instruction needs at least one of uetr or endToEndId");
  if (ins.uetr !== undefined) {
    if (UETR_RE.test(ins.uetr)) c.pass("SLE-004", `UETR ${ins.uetr} is a well-formed UUIDv4`);
    else c.error("SLE-004", `UETR "${ins.uetr}" is not a lowercase UUIDv4 (ISO 20022 UUIDv4Identifier)`);
  }
  for (const k of ["endToEndId", "transactionId", "instructionId", "messageId"] as const) {
    const v = ins[k];
    if (v !== undefined && (!isStr(v) || v.length > 35)) c.error("SLE-005", `instruction.${k} must be 1-35 characters (Max35Text)`);
  }
  if (ins.messageType !== undefined && !/^(pacs\.00[89]|pain\.001)\.\d{3}\.\d{2}$/.test(ins.messageType)) {
    c.warn("SLE-005", `instruction.messageType "${ins.messageType}" is not a pacs.008, pacs.009 or pain.001 identifier`);
  }

  // SLE-006 code values
  const instrOk = checkCode(c, "SLE-006", "instrument.type", e.instrument.type, INSTRUMENT_TYPES);
  checkCode(c, "SLE-006", "finality.status", e.finality.status, FINALITY_STATUSES);
  checkCode(c, "SLE-006", "evidenceSource.type", e.evidenceSource.type, EVIDENCE_SOURCE_TYPES);
  checkCode(c, "SLE-006", "ledgerTransaction.type", e.ledgerTransaction.type, LEDGER_TX_TYPES);
  if (!Array.isArray(e.finality.basis)) c.error("SLE-006", "finality.basis must be an array of codes");
  else e.finality.basis.forEach((b, i) => checkCode(c, "SLE-006", `finality.basis[${i}]`, b, FINALITY_BASES));
  if (e.leg?.role !== undefined) checkCode(c, "SLE-006", "leg.role", e.leg.role, LEG_ROLES);
  if (e.referenceBinding !== undefined) checkCode(c, "SLE-006", "referenceBinding.method", e.referenceBinding.method, REFERENCE_BINDING_METHODS);

  const type = e.instrument.type;
  const isToken = TOKEN_INSTRUMENTS.has(type);
  const L = e.ledger;

  // SLE-007..008 ledger identification
  if (!L.chainId && !L.dli && !L.clearingSystem && !L.proprietary) {
    c.error("SLE-007", "ledger needs at least one of chainId (CAIP-2), dli (ISO 24165), clearingSystem or proprietary");
  }
  if (L.clearingSystem !== undefined && !/^[A-Z0-9]{1,3}$/.test(L.clearingSystem)) {
    c.error("SLE-007", `ledger.clearingSystem "${L.clearingSystem}" must be an ExternalCashClearingSystem1Code (1-3 characters)`);
  }
  if (L.proprietary !== undefined && (!isObj(L.proprietary) || !isStr(L.proprietary.id) || L.proprietary.id.length > 35)) {
    c.error("SLE-007", "ledger.proprietary.id must be 1-35 characters");
  }
  if (L.dli !== undefined && !DTI_RE.test(L.dli)) c.error("SLE-007", `ledger.dli "${L.dli}" is not a 9-character ISO 24165 identifier`);
  if (type === "RTGS" && !L.clearingSystem && !L.proprietary) c.error("SLE-007", "RTGS legs must identify the system with clearingSystem or proprietary");
  if (isToken && !L.chainId && !L.dli && !L.proprietary) c.error("SLE-007", `${type} legs must identify the ledger with chainId, dli or proprietary`);
  if (L.chainId !== undefined) {
    if (CAIP2_RE.test(L.chainId)) c.pass("SLE-008", `ledger.chainId ${L.chainId} is valid CAIP-2`);
    else c.error("SLE-008", `ledger.chainId "${L.chainId}" is not a CAIP-2 chain identifier`);
  }

  // SLE-009..010 asset
  const A = e.asset;
  if (!isStr(A.referenceCurrency) || !CCY_RE.test(A.referenceCurrency)) {
    c.error("SLE-009", `asset.referenceCurrency must be an ISO 4217 code (got ${JSON.stringify(A.referenceCurrency)})`);
  }
  if (A.dti !== undefined && !DTI_RE.test(A.dti)) c.error("SLE-009", `asset.dti "${A.dti}" is not a 9-character ISO 24165 DTI`);
  if (isToken && !A.dti && !A.tokenId) c.error("SLE-009", `${type} legs must identify the asset with dti or tokenId`);
  if (type === "RTGS" && A.tokenId) c.warn("SLE-009", "RTGS legs normally have no tokenId");
  if (A.decimals !== undefined && (!Number.isInteger(A.decimals) || A.decimals < 0 || A.decimals > 36)) {
    c.error("SLE-009", "asset.decimals must be an integer between 0 and 36");
  }
  if (A.tokenId !== undefined) {
    if (!CAIP19_RE.test(A.tokenId)) c.error("SLE-010", `asset.tokenId "${A.tokenId}" is not a CAIP-19 asset identifier`);
    else if (L.chainId && !A.tokenId.startsWith(`${L.chainId}/`)) c.error("SLE-010", `asset.tokenId is on a different chain than ledger.chainId ${L.chainId}`);
    else {
      const known = lookupAsset(A.tokenId);
      if (known) {
        if (known.referenceCurrency !== A.referenceCurrency) {
          c.error("SLE-010", `${known.symbol} is denominated in ${known.referenceCurrency}, not ${A.referenceCurrency}`);
        } else c.pass("SLE-010", `asset ${A.tokenId} is ${known.symbol} (${known.issuerName}), ${known.referenceCurrency}`);
        if (A.decimals !== undefined && A.decimals !== known.decimals) c.error("SLE-010", `${known.symbol} has ${known.decimals} decimals, not ${A.decimals}`);
      } else c.info("SLE-010", `asset ${A.tokenId} is not in the built-in registry; on-chain checks will read its decimals`);
    }
  }

  // SLE-011 ledger transaction reference
  const T = e.ledgerTransaction;
  if (!isStr(T.id) || T.id.length > 140) c.error("SLE-011", "ledgerTransaction.id must be 1-140 characters");
  else if (T.type === "TXHS") {
    const ok = isTxHashForLedger(L.chainId, T.id);
    if (ok === false) c.error("SLE-011", `ledgerTransaction.id "${T.id}" is not a valid transaction hash/signature for ${L.chainId}`);
    else if (ok) c.pass("SLE-011", `transaction reference is a well-formed ${L.chainId} hash/signature (${T.id.length} characters)`);
  }
  if (T.eventIndex !== undefined && (!Number.isInteger(T.eventIndex) || T.eventIndex < 0)) c.error("SLE-011", "ledgerTransaction.eventIndex must be a non-negative integer");
  if (T.blockNumber !== undefined && (!Number.isInteger(T.blockNumber) || T.blockNumber < 0)) c.error("SLE-011", "ledgerTransaction.blockNumber must be a non-negative integer");

  // SLE-012 ledger accounts
  for (const side of ["sender", "receiver"] as const) {
    const acct = e[side];
    if (acct === undefined) continue;
    if (!isObj(acct) || !isStr(acct.address) || acct.address.length > 140) {
      c.error("SLE-012", `${side}.address must be 1-140 characters`);
      continue;
    }
    const ok = isAddressForLedger(L.chainId, acct.address);
    if (ok === false) c.error("SLE-012", `${side}.address "${acct.address}" is not a valid ${L.chainId} address`);
    checkParty(c, `${side}.owner`, acct.owner);
  }
  if (isToken && !e.receiver) c.warn("SLE-012", "receiver is missing; the recipient cannot be checked");

  // SLE-013..014 amounts
  const amt = e.amount;
  if (!isStr(amt.value) || !DECIMAL_RE.test(amt.value)) c.error("SLE-013", `amount.value must be a decimal string (got ${JSON.stringify(amt.value)})`);
  else if (decimalEquals(amt.value, "0")) c.error("SLE-013", "amount.value must be greater than zero");
  else if (fractionDigits(amt.value) > 5) c.error("SLE-013", "amount.value has more than 5 fraction digits (ISO 20022 ActiveCurrencyAndAmount)");
  if (!isStr(amt.currency) || !CCY_RE.test(amt.currency)) c.error("SLE-013", "amount.currency must be an ISO 4217 code");
  else if (A.referenceCurrency && amt.currency !== A.referenceCurrency) {
    c.error("SLE-013", `amount.currency ${amt.currency} differs from asset.referenceCurrency ${A.referenceCurrency}`);
  }
  if (e.tokenQuantity !== undefined) {
    if (!DECIMAL_RE.test(e.tokenQuantity)) c.error("SLE-014", "tokenQuantity must be a decimal string");
    else if (isStr(amt.value) && DECIMAL_RE.test(amt.value) && !decimalEquals(e.tokenQuantity, amt.value)) {
      c.warn("SLE-014", `tokenQuantity ${e.tokenQuantity} differs from amount ${amt.value}: the conversion rate is not stated, so par cannot be assumed`);
    }
  } else if (isToken && !c.hasErrors("SLE-013")) {
    c.info("SLE-014", "tokenQuantity not given; the token is assumed to settle at par with amount");
  }

  // SLE-015 dates and times
  const now = opts.now ?? new Date();
  if (!isValidDate(e.valueDate)) c.error("SLE-015", `valueDate "${e.valueDate}" is not an ISO date`);
  const dtFields = [["createdAt", e.createdAt], ["settlementDateTime", e.settlementDateTime], ["finality.finalityDateTime", e.finality.finalityDateTime], ["evidenceSource.retrievedAt", e.evidenceSource.retrievedAt]] as const;
  for (const [label, v] of dtFields) {
    if (v !== undefined && !isValidDateTime(v)) c.error("SLE-015", `${label} "${v}" is not an ISO 8601 date-time with a UTC offset`);
  }
  if (!c.hasErrors("SLE-015")) {
    const settled = Date.parse(e.settlementDateTime);
    if (Date.parse(e.createdAt) < settled) c.warn("SLE-015", "createdAt is earlier than settlementDateTime");
    if (Date.parse(e.createdAt) > now.getTime() + 5 * 60_000) c.error("SLE-015", "createdAt is in the future");
    if (e.finality.finalityDateTime && Date.parse(e.finality.finalityDateTime) < settled) {
      c.error("SLE-015", "finality.finalityDateTime is earlier than settlementDateTime");
    }
    const dayDiff = Math.round((Date.parse(`${e.valueDate}T00:00:00Z`) - Date.parse(`${e.settlementDateTime.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
    if (Math.abs(dayDiff) > 1) c.warn("SLE-015", `valueDate ${e.valueDate} is ${dayDiff} days from the settlement timestamp`);
  }

  // SLE-016 finality consistency
  const F = e.finality;
  const basis = Array.isArray(F.basis) ? F.basis : [];
  if (F.status === "FINL" && basis.length === 0) c.error("SLE-016", "a FINL status needs at least one finality basis");
  if ((F.status === "FINL" || F.status === "PROV") && !F.asserter) {
    c.error("SLE-016", `a ${F.status} status needs finality.asserter: the party that asserts it`);
  }
  checkParty(c, "finality.asserter", F.asserter);
  if (basis.includes("PRBL")) {
    if (!Number.isInteger(F.confirmations) || !Number.isInteger(F.requiredConfirmations)) {
      c.error("SLE-016", "basis PRBL needs integer confirmations and requiredConfirmations");
    } else if (F.status === "FINL" && F.confirmations! < F.requiredConfirmations!) {
      c.error("SLE-016", `FINL claimed with ${F.confirmations} confirmations, below the stated policy of ${F.requiredConfirmations}`);
    }
  }
  if (basis.includes("LGDS") && (!isObj(F.designatedSystem) || !isStr(F.designatedSystem.name))) {
    c.error("SLE-016", "basis LGDS needs designatedSystem.name (the designated or recognised system)");
  }
  if (basis.includes("OPAT")) {
    if (!isObj(F.attestation)) c.error("SLE-016", "basis OPAT needs an attestation with an attestor");
    else checkParty(c, "finality.attestation.attestor", F.attestation.attestor ?? {});
  }
  if (basis.includes("BOOK") && isToken) c.warn("SLE-016", `basis BOOK is unusual for a ${type} leg`);
  if ((basis.includes("DTRM") || basis.includes("PRBL") || basis.includes("LAYR")) && !L.chainId && !L.dli && !L.proprietary) {
    c.error("SLE-016", "consensus-based finality needs an identified ledger");
  }
  if (F.status === "PROV" && !F.finalSettlementRef) {
    c.warn("SLE-016", "PROV leg without finalSettlementRef: nothing says where final settlement happens");
  }
  if (F.finalSettlementRef !== undefined && (!isStr(F.finalSettlementRef) || F.finalSettlementRef.length > 35)) {
    c.error("SLE-016", "finality.finalSettlementRef must be an evidenceId (1-35 characters)");
  }
  if (F.status === "FINL" && !F.finalityDateTime) c.info("SLE-016", "finality.finalityDateTime not given; the settlement timestamp is used");
  if (!c.hasErrors("SLE-016") && !c.hasErrors("SLE-006")) {
    const who = F.asserter?.name ?? F.asserter?.bic ?? F.asserter?.lei;
    c.pass("SLE-016", `finality ${F.status} on basis ${basis.join("+") || "none"}${who ? `, asserted by ${who}` : ""}, is internally consistent`);
  }

  // SLE-017 instrument details
  if (instrOk && (type === "STBC" || type === "TDEP" || type === "CBTK") && !e.instrument.issuer) {
    c.warn("SLE-017", `${type} legs should name the issuer whose liability settled the obligation`);
  }
  checkParty(c, "instrument.issuer", e.instrument.issuer);

  // SLE-018 reference binding
  const B = e.referenceBinding;
  if (!B) {
    if (isToken) c.warn("SLE-018", "no referenceBinding: the link between instruction and ledger transaction is asserted only by this record");
  } else if (B.method === "OFFL") {
    c.warn("SLE-018", "referenceBinding OFFL: the ledger transaction carries no reference to the instruction");
  } else if (B.method === "MEMO" || B.method === "CDSF") {
    if (!isStr(B.value)) c.error("SLE-018", `referenceBinding ${B.method} needs the bound value`);
    else if (B.value !== ins.uetr && B.value !== ins.endToEndId) c.error("SLE-018", `referenceBinding value "${B.value}" is neither the UETR nor the EndToEndId`);
    else c.pass("SLE-018", `referenceBinding ${B.method} binds ${B.value === ins.uetr ? "the UETR" : "the EndToEndId"}`);
  } else if (B.method === "ANON") {
    if (!ins.uetr) c.error("SLE-018", "referenceBinding ANON needs instruction.uetr");
    else c.pass("SLE-018", "referenceBinding ANON: authorisation nonce must equal keccak256(UETR)");
  } else if (B.method === "LREF" && !isStr(B.value)) {
    c.error("SLE-018", "referenceBinding LREF needs the ledger-native reference value");
  }

  // SLE-019 evidence source
  const S = e.evidenceSource;
  if (S.type === "SELF") c.warn("SLE-019", "evidence is self-declared (SELF): low assurance unless independently verified");
  if (!S.retrievedAt) c.warn("SLE-019", "evidenceSource.retrievedAt is missing");
  if (S.provider !== undefined && (!isStr(S.provider) || S.provider.length > 256)) c.error("SLE-019", "evidenceSource.provider must be 1-256 characters");

  if (!c.hasErrors()) c.pass("SLE-000", `evidence record ${e.evidenceId} conforms to ${PROFILE_VERSION}`);
  return c.findings;
}
