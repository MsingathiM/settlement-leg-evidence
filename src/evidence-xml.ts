import { at, findAll, isoDate, readIsoDocument, text } from "./iso.js";
import { PROFILE_VERSION, Party, SettlementLegEvidence } from "./model.js";

type Node = Record<string, unknown>;

/** Facts already present on the reporting message, used to cross-check the embedded record. */
export interface HostFacts {
  messageType: string;
  family: string;
  uetr?: string;
  endToEndId?: string;
  transactionId?: string;
  instructionId?: string;
  messageId?: string;
  originalMessageType?: string;
  /** pacs.002 TxSts, when the host is a status report. */
  txStatus?: string;
  /** camt.054 entry status code, when the host is a notification. */
  entryStatus?: string;
  entryAmount?: { value: string; currency: string };
  entryValueDate?: string;
  /** camt.054 AcctSvcrRef. Max35Text, so a ledger hash will not fit whole. */
  accountServicerRef?: string;
  /** How many transaction details share the entry. Amount is compared only when this is 1. */
  transactionsInEntry?: number;
}

export interface EmbeddedEvidence {
  evidence: SettlementLegEvidence;
  host: HostFacts;
}

function list(v: unknown): unknown[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function party(node: unknown): Party | undefined {
  if (!node || typeof node !== "object") return undefined;
  const out: Party = {};
  const name = text(at(node, "Nm"));
  const lei = text(at(node, "LEI"));
  const bic = text(at(node, "BICFI"));
  if (name) out.name = name;
  if (lei) out.lei = lei;
  if (bic) out.bic = bic;
  return out.name || out.lei || out.bic ? out : undefined;
}

function integer(node: unknown, path: string): number | undefined {
  const raw = text(at(node, path));
  if (raw === undefined) return undefined;
  return /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
}

function money(node: unknown): { value: string; currency: string } | undefined {
  const value = text(node);
  if (!value) return undefined;
  const currency = node && typeof node === "object" ? String((node as Node)["@Ccy"] ?? "") : "";
  return { value, currency };
}

function defined<T extends object>(obj: T): T {
  for (const key of Object.keys(obj)) {
    if (obj[key as keyof T] === undefined) delete obj[key as keyof T];
  }
  return obj;
}

/** Maps one SttlmLegEvdnc element to the profile. Instruction identifiers may be absent; the host message fills them. */
export function mapSettlementLegEvidence(node: unknown): SettlementLegEvidence {
  const amt = money(at(node, "Amt"));
  const proprietary = text(at(node, "Ldgr/Prtry/Id"));
  const designated = text(at(node, "Fnlty/DsgntSys/Nm"));
  const attestor = party(at(node, "Fnlty/Attstn/Attstr"));
  const sender = text(at(node, "Sndr/Adr"));
  const receiver = text(at(node, "Rcvr/Adr"));
  const role = text(at(node, "Leg/Role"));
  const sequence = integer(node, "Leg/Seq");
  const binding = text(at(node, "RefBdg/Mtd"));
  const example = text(at(node, "Exmpl"));

  return {
    profile: text(at(node, "Prfl")) ?? PROFILE_VERSION,
    ...(example !== undefined ? { example: example === "true" } : {}),
    evidenceId: text(at(node, "EvdncId")) ?? "",
    createdAt: text(at(node, "CreDtTm")) ?? "",
    instruction: defined({
      uetr: text(at(node, "InstrRef/UETR")),
      endToEndId: text(at(node, "InstrRef/EndToEndId")),
      transactionId: text(at(node, "InstrRef/TxId")),
      instructionId: text(at(node, "InstrRef/InstrId")),
      messageId: text(at(node, "InstrRef/MsgId")),
      messageType: text(at(node, "InstrRef/MsgTp")),
    }),
    ...(role || sequence !== undefined ? { leg: defined({ role, sequence }) } : {}),
    instrument: defined({
      type: text(at(node, "Instrm/Tp")) ?? "",
      issuer: party(at(node, "Instrm/Issr")),
      regulatoryClassification: text(at(node, "Instrm/RegnClssfctn")),
    }),
    ledger: defined({
      chainId: text(at(node, "Ldgr/ChainId")),
      dli: text(at(node, "Ldgr/Dli")),
      clearingSystem: text(at(node, "Ldgr/ClrSys")),
      proprietary: proprietary ? defined({ id: proprietary, issuer: text(at(node, "Ldgr/Prtry/Issr")) }) : undefined,
      name: text(at(node, "Ldgr/Nm")),
    }),
    asset: defined({
      dti: text(at(node, "Asst/Dti")),
      tokenId: text(at(node, "Asst/TknId")),
      symbol: text(at(node, "Asst/Symb")),
      referenceCurrency: text(at(node, "Asst/RefCcy")) ?? "",
      decimals: integer(node, "Asst/Dcmls"),
    }),
    ledgerTransaction: defined({
      id: text(at(node, "LdgrTx/Id")) ?? "",
      type: text(at(node, "LdgrTx/Tp")) ?? "",
      eventIndex: integer(node, "LdgrTx/EvtIndx"),
      blockNumber: integer(node, "LdgrTx/BlckNb"),
      blockHash: text(at(node, "LdgrTx/BlckHash")),
    }),
    ...(sender ? { sender: defined({ address: sender, owner: party(at(node, "Sndr/Ownr")) }) } : {}),
    ...(receiver ? { receiver: defined({ address: receiver, owner: party(at(node, "Rcvr/Ownr")) }) } : {}),
    amount: amt ?? { value: "", currency: "" },
    ...(text(at(node, "TknQty")) ? { tokenQuantity: text(at(node, "TknQty")) } : {}),
    valueDate: text(at(node, "ValDt")) ?? "",
    settlementDateTime: text(at(node, "SttlmDtTm")) ?? "",
    finality: defined({
      status: text(at(node, "Fnlty/Sts")) ?? "",
      basis: list(at(node, "Fnlty/Bsis")).map((b) => text(b) ?? "").filter((b) => b !== ""),
      asserter: party(at(node, "Fnlty/Assrtr")),
      finalityDateTime: text(at(node, "Fnlty/FnltyDtTm")),
      confirmations: integer(node, "Fnlty/Conf"),
      requiredConfirmations: integer(node, "Fnlty/ReqdConf"),
      designatedSystem: designated
        ? defined({
            name: designated,
            authority: text(at(node, "Fnlty/DsgntSys/Authrty")),
            reference: text(at(node, "Fnlty/DsgntSys/Ref")),
          })
        : undefined,
      attestation: attestor
        ? defined({
            attestor,
            reference: text(at(node, "Fnlty/Attstn/Ref")),
            dateTime: text(at(node, "Fnlty/Attstn/DtTm")),
          })
        : undefined,
      finalSettlementRef: text(at(node, "Fnlty/FnlSttlmRef")),
    }),
    ...(binding ? { referenceBinding: defined({ method: binding, value: text(at(node, "RefBdg/Val")) }) } : {}),
    evidenceSource: defined({
      type: text(at(node, "EvdncSrc/Tp")) ?? "",
      provider: text(at(node, "EvdncSrc/Prvdr")),
      retrievedAt: text(at(node, "EvdncSrc/RtrvdDtTm")),
    }),
  };
}

function fillFromHost(evidence: SettlementLegEvidence, host: HostFacts): SettlementLegEvidence {
  const ins = evidence.instruction;
  if (!ins.uetr && host.uetr) ins.uetr = host.uetr;
  if (!ins.endToEndId && host.endToEndId) ins.endToEndId = host.endToEndId;
  if (!ins.transactionId && host.transactionId) ins.transactionId = host.transactionId;
  if (!ins.instructionId && host.instructionId) ins.instructionId = host.instructionId;
  if (!ins.messageId && host.messageId) ins.messageId = host.messageId;
  if (!ins.messageType && host.originalMessageType) ins.messageType = host.originalMessageType;
  return evidence;
}

/**
 * Reads settlement-leg evidence carried in the supplementary data of a
 * pacs.002 status report or a camt.052/053/054 report. This parses one
 * message. It does not build a statement.
 */
export function extractEvidence(xml: string): EmbeddedEvidence[] {
  const doc = readIsoDocument(xml);
  const items: EmbeddedEvidence[] = [];

  if (doc.family === "pacs.002") {
    for (const tx of list(doc.root["TxInfAndSts"])) {
      const envelopes = findAll(tx, "SttlmLegEvdnc");
      if (envelopes.length === 0) continue;
      const host: HostFacts = defined({
        messageType: doc.messageType,
        family: doc.family,
        uetr: text(at(tx, "OrgnlUETR")),
        endToEndId: text(at(tx, "OrgnlEndToEndId")),
        transactionId: text(at(tx, "OrgnlTxId")),
        instructionId: text(at(tx, "OrgnlInstrId")),
        messageId: text(at(tx, "OrgnlGrpInf/OrgnlMsgId")),
        originalMessageType: text(at(tx, "OrgnlGrpInf/OrgnlMsgNmId")),
        txStatus: text(at(tx, "TxSts")),
        entryAmount: money(at(tx, "OrgnlTxRef/IntrBkSttlmAmt")),
        entryValueDate: isoDate(at(tx, "OrgnlTxRef/IntrBkSttlmDt")),
      });
      for (const env of envelopes) items.push({ evidence: fillFromHost(mapSettlementLegEvidence(env), host), host });
    }
  } else if (doc.family === "camt.052" || doc.family === "camt.053" || doc.family === "camt.054") {
    for (const ntry of findAll(doc.root, "Ntry")) {
      const txs = findAll(ntry, "TxDtls");
      const targets = txs.length > 0 ? txs : [ntry];
      for (const tx of targets) {
        const envelopes = findAll(tx, "SttlmLegEvdnc");
        if (envelopes.length === 0) continue;
        const host: HostFacts = defined({
          messageType: doc.messageType,
          family: doc.family,
          uetr: text(at(tx, "Refs/UETR")),
          endToEndId: text(at(tx, "Refs/EndToEndId")),
          transactionId: text(at(tx, "Refs/TxId")),
          instructionId: text(at(tx, "Refs/InstrId")),
          messageId: text(at(tx, "Refs/MsgId")),
          entryStatus: text(at(ntry, "Sts/Cd")),
          entryAmount: money(at(ntry, "Amt")),
          entryValueDate: isoDate(at(ntry, "ValDt")),
          accountServicerRef: text(at(ntry, "AcctSvcrRef")),
          transactionsInEntry: Math.max(txs.length, 1),
        });
        for (const env of envelopes) items.push({ evidence: fillFromHost(mapSettlementLegEvidence(env), host), host });
      }
    }
  } else {
    throw new Error(`${doc.messageType} is an instruction, not a status or reporting message. Pass it with --instruction.`);
  }

  if (items.length === 0) {
    throw new Error(`${doc.messageType} has no SttlmLegEvdnc element in supplementary data`);
  }
  return items;
}
