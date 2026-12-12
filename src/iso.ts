import { XMLParser } from "fast-xml-parser";

type Node = Record<string, unknown>;

const ARRAY_TAGS = new Set(["CdtTrfTxInf", "PmtInf", "Ntry", "NtryDtls", "TxDtls", "SplmtryData", "TxInfAndSts", "Bsis", "Ustrd"]);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  isArray: (name) => ARRAY_TAGS.has(name),
});

export function parseXml(xml: string): Node {
  return parser.parse(xml) as Node;
}

const ROOTS: Record<string, string> = {
  FIToFICstmrCdtTrf: "pacs.008",
  FICdtTrf: "pacs.009",
  CstmrCdtTrfInitn: "pain.001",
  FIToFIPmtStsRpt: "pacs.002",
  BkToCstmrAcctRpt: "camt.052",
  BkToCstmrStmt: "camt.053",
  BkToCstmrDbtCdtNtfctn: "camt.054",
};

export interface IsoDocument {
  messageType: string;
  family: string;
  root: Node;
  document: Node;
}

export interface LedgerAccountRef {
  role: string;
  id: string;
  kind: "IBAN" | "Othr" | "Prxy";
  scheme?: string;
}

export interface InstructionTx {
  messageType: string;
  family: "pacs.008" | "pacs.009" | "pain.001";
  messageId?: string;
  uetr?: string;
  endToEndId?: string;
  transactionId?: string;
  instructionId?: string;
  amount?: { value: string; currency: string };
  amountElement: string;
  date?: string;
  dateElement?: string;
  settlementMethod?: string;
  clearingSystem?: string;
  accounts: LedgerAccountRef[];
  debtorAgentBic?: string;
  creditorAgentBic?: string;
}

export function findAll(node: unknown, key: string, out: unknown[] = []): unknown[] {
  if (Array.isArray(node)) node.forEach((n) => findAll(n, key, out));
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (k === key) {
        if (Array.isArray(v)) out.push(...v);
        else out.push(v);
      } else findAll(v, key, out);
    }
  }
  return out;
}

export function text(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (typeof v === "object" && "#text" in (v as Node)) return String((v as Node)["#text"]);
  return undefined;
}

export function at(node: unknown, path: string): unknown {
  let cur: unknown = node;
  for (const part of path.split("/")) {
    if (cur === undefined || cur === null) return undefined;
    if (Array.isArray(cur)) cur = cur[0];
    cur = (cur as Node)[part];
  }
  return Array.isArray(cur) && cur.length === 1 && typeof cur[0] !== "object" ? cur[0] : cur;
}

const str = (node: unknown, path: string) => text(at(node, path));

export function readIsoDocument(xml: string): IsoDocument {
  const parsed = parseXml(xml);
  const docs = findAll(parsed, "Document") as Node[];
  const document = docs[0];
  if (!document) throw new Error("no ISO 20022 <Document> element found");
  const ns = typeof document["@xmlns"] === "string" ? (document["@xmlns"] as string) : "";
  const m = /(pacs|pain|camt)\.\d{3}\.\d{3}\.\d{2}/.exec(ns);
  for (const [tag, family] of Object.entries(ROOTS)) {
    if (document[tag]) {
      return { messageType: m ? m[0] : `${family}.001.xx`, family, root: document[tag] as Node, document };
    }
  }
  throw new Error(`unsupported ISO 20022 message (namespace "${ns}")`);
}

function account(role: string, acct: unknown): LedgerAccountRef[] {
  if (!acct || typeof acct !== "object") return [];
  const out: LedgerAccountRef[] = [];
  const iban = str(acct, "Id/IBAN");
  if (iban) out.push({ role, id: iban, kind: "IBAN" });
  const othr = str(acct, "Id/Othr/Id");
  if (othr) out.push({ role, id: othr, kind: "Othr", scheme: str(acct, "Id/Othr/SchmeNm/Cd") ?? str(acct, "Id/Othr/SchmeNm/Prtry") });
  const prxy = str(acct, "Prxy/Id");
  if (prxy) out.push({ role, id: prxy, kind: "Prxy", scheme: str(acct, "Prxy/Tp/Cd") ?? str(acct, "Prxy/Tp/Prtry") });
  return out;
}

export function isoDate(v: unknown): string | undefined {
  const t = text(v);
  if (t) return t.slice(0, 10);
  return text(at(v, "Dt")) ?? text(at(v, "DtTm"))?.slice(0, 10);
}

const ACCOUNT_ROLES = ["DbtrAcct", "DbtrAgtAcct", "CdtrAgtAcct", "CdtrAcct", "IntrmyAgt1Acct", "InstgRmbrsmntAgtAcct", "InstdRmbrsmntAgtAcct"];

export function extractInstructions(doc: IsoDocument): InstructionTx[] {
  const fam = doc.family;
  const r = doc.root;
  const msgId = str(r, "GrpHdr/MsgId");
  if (fam === "pacs.008" || fam === "pacs.009") {
    const sttlmMtd = str(r, "GrpHdr/SttlmInf/SttlmMtd");
    const clrSys = str(r, "GrpHdr/SttlmInf/ClrSys/Cd") ?? str(r, "GrpHdr/SttlmInf/ClrSys/Prtry");
    const grpDate = isoDate(at(r, "GrpHdr/IntrBkSttlmDt"));
    const grpSttlmAcct = account("SttlmAcct", at(r, "GrpHdr/SttlmInf/SttlmAcct"));
    const txs = (r["CdtTrfTxInf"] as Node[] | undefined) ?? [];
    return txs.map((tx) => {
      const amtNode = at(tx, "IntrBkSttlmAmt");
      const accounts = [...grpSttlmAcct, ...ACCOUNT_ROLES.flatMap((role) => account(role, (tx as Node)[role]))];
      const txDate = isoDate(at(tx, "IntrBkSttlmDt"));
      return {
        messageType: doc.messageType,
        family: fam,
        messageId: msgId,
        uetr: str(tx, "PmtId/UETR"),
        endToEndId: str(tx, "PmtId/EndToEndId"),
        transactionId: str(tx, "PmtId/TxId"),
        instructionId: str(tx, "PmtId/InstrId"),
        amount: text(amtNode) ? { value: text(amtNode)!, currency: String((amtNode as Node)["@Ccy"] ?? "") } : undefined,
        amountElement: "IntrBkSttlmAmt",
        date: txDate ?? grpDate,
        dateElement: "IntrBkSttlmDt",
        settlementMethod: sttlmMtd,
        clearingSystem: clrSys,
        accounts,
        debtorAgentBic: str(tx, fam === "pacs.009" ? "Dbtr/FinInstnId/BICFI" : "DbtrAgt/FinInstnId/BICFI"),
        creditorAgentBic: str(tx, fam === "pacs.009" ? "Cdtr/FinInstnId/BICFI" : "CdtrAgt/FinInstnId/BICFI"),
      } satisfies InstructionTx;
    });
  }
  if (fam === "pain.001") {
    const out: InstructionTx[] = [];
    for (const pmtInf of (r["PmtInf"] as Node[] | undefined) ?? []) {
      const date = isoDate(at(pmtInf, "ReqdExctnDt"));
      const dbtrAccts = account("DbtrAcct", pmtInf["DbtrAcct"]);
      for (const tx of (pmtInf["CdtTrfTxInf"] as Node[] | undefined) ?? []) {
        const amtNode = at(tx, "Amt/InstdAmt");
        out.push({
          messageType: doc.messageType,
          family: "pain.001",
          messageId: msgId,
          uetr: str(tx, "PmtId/UETR"),
          endToEndId: str(tx, "PmtId/EndToEndId"),
          instructionId: str(tx, "PmtId/InstrId"),
          amount: text(amtNode) ? { value: text(amtNode)!, currency: String((amtNode as Node)["@Ccy"] ?? "") } : undefined,
          amountElement: "Amt/InstdAmt",
          date,
          dateElement: "ReqdExctnDt",
          accounts: [...dbtrAccts, ...account("CdtrAcct", tx["CdtrAcct"]), ...account("CdtrAgtAcct", tx["CdtrAgtAcct"])],
          debtorAgentBic: str(pmtInf, "DbtrAgt/FinInstnId/BICFI"),
          creditorAgentBic: str(tx, "CdtrAgt/FinInstnId/BICFI"),
        });
      }
    }
    return out;
  }
  throw new Error(`${doc.messageType} is not a payment instruction (expected pacs.008, pacs.009 or pain.001)`);
}
