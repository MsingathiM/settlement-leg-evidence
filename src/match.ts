import { HostFacts } from "./evidence-xml.js";
import { decimalEquals, sameAddress } from "./formats.js";
import { InstructionTx } from "./iso.js";
import { Finding, SettlementLegEvidence } from "./model.js";

function differs(a: string | undefined, b: string | undefined): boolean {
  return a !== undefined && b !== undefined && a !== b;
}

/**
 * The instruction names the obligation. The evidence names the settlement leg.
 * They must share a reference, and the money must agree where both state it.
 */
export function matchInstruction(ins: InstructionTx, ev: SettlementLegEvidence): Finding[] {
  const out: Finding[] = [];
  const ref = ev.instruction;
  const sharedUetr = ins.uetr !== undefined && ins.uetr === ref.uetr;
  const sharedE2e = ins.endToEndId !== undefined && ins.endToEndId === ref.endToEndId;
  if (!sharedUetr && !sharedE2e) {
    out.push({
      rule: "SLE-040",
      level: "error",
      message: "instruction and evidence share neither UETR nor EndToEndId",
    });
  } else {
    out.push({
      rule: "SLE-040",
      level: "pass",
      message: `linked on ${[sharedUetr ? `UETR ${ins.uetr}` : "", sharedE2e ? `EndToEndId ${ins.endToEndId}` : ""].filter(Boolean).join(" and ")}`,
    });
  }
  if (differs(ins.uetr, ref.uetr)) out.push({ rule: "SLE-040", level: "error", message: `UETR ${ins.uetr} on the instruction differs from ${ref.uetr} on the evidence` });
  if (differs(ins.endToEndId, ref.endToEndId)) {
    out.push({ rule: "SLE-040", level: "error", message: `EndToEndId ${ins.endToEndId} differs from ${ref.endToEndId}` });
  }
  if (differs(ins.instructionId, ref.instructionId)) out.push({ rule: "SLE-040", level: "warning", message: `InstrId differs (${ins.instructionId} vs ${ref.instructionId})` });
  if (differs(ins.messageId, ref.messageId)) out.push({ rule: "SLE-040", level: "warning", message: `message id differs (${ins.messageId} vs ${ref.messageId})` });

  if (!ins.amount || !ev.amount?.value) {
    out.push({ rule: "SLE-041", level: "error", message: "amount missing on the instruction or the evidence" });
  } else if (ins.amount.currency !== ev.amount.currency) {
    out.push({
      rule: "SLE-041",
      level: "warning",
      message: `instruction ${ins.amountElement} is ${ins.amount.value} ${ins.amount.currency} and the leg is ${ev.amount.value} ${ev.amount.currency}. No exchange rate is carried, so the amounts were not compared.`,
    });
  } else if (!decimalEquals(ins.amount.value, ev.amount.value)) {
    out.push({
      rule: "SLE-041",
      level: "error",
      message: `instruction ${ins.amountElement} ${ins.amount.value} ${ins.amount.currency} differs from evidence amount ${ev.amount.value}`,
    });
  } else {
    out.push({ rule: "SLE-041", level: "pass", message: `amount ${ev.amount.value} ${ev.amount.currency} matches the instruction` });
  }

  if (ins.date && ev.valueDate && ins.date !== ev.valueDate) {
    out.push({
      rule: "SLE-042",
      level: "warning",
      message: `instruction ${ins.dateElement} ${ins.date} differs from evidence value date ${ev.valueDate}`,
    });
  } else if (ins.date && ev.valueDate) {
    out.push({ rule: "SLE-042", level: "pass", message: `value date ${ev.valueDate} matches the instruction` });
  }

  const addressLike = ins.accounts.filter((a) => a.id.startsWith("0x") || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a.id));
  if (ev.receiver) {
    const hit = addressLike.find((a) => sameAddress(ev.ledger.chainId, a.id, ev.receiver!.address));
    if (hit) out.push({ rule: "SLE-043", level: "pass", message: `receiver ${ev.receiver.address} matches ${hit.role} on the instruction` });
    else if (addressLike.length > 0) {
      out.push({ rule: "SLE-043", level: "error", message: `receiver ${ev.receiver.address} matches no ledger account on the instruction` });
    } else {
      out.push({
        rule: "SLE-043",
        level: "info",
        message: "the instruction names no ledger account. The recipient is checked against the ledger transaction, not against the payment message.",
      });
    }
  }

  if (ins.settlementMethod && (ev.instrument.type === "STBC" || ev.instrument.type === "TDEP" || ev.instrument.type === "CBTK") && ins.settlementMethod !== "CLRG") {
    out.push({
      rule: "SLE-044",
      level: "info",
      message: `instruction settlement method is ${ins.settlementMethod}. It does not describe the ${ev.instrument.type} leg; the evidence record does.`,
    });
  }
  return out;
}

const REJECTED = new Set(["RJCT"]);

/**
 * Cross-checks the reporting message's own fields against the embedded record.
 * A pacs.002 status such as ACSC is an account-entry status. It is not a finality basis.
 */
export function matchHost(host: HostFacts, ev: SettlementLegEvidence): Finding[] {
  const out: Finding[] = [];
  const ref = ev.instruction;
  if (differs(host.uetr, ref.uetr)) out.push({ rule: "SLE-045", level: "error", message: `reporting message UETR ${host.uetr} differs from the evidence` });
  if (differs(host.endToEndId, ref.endToEndId)) out.push({ rule: "SLE-045", level: "error", message: `reporting message EndToEndId ${host.endToEndId} differs from the evidence` });

  if (host.txStatus) {
    const finl = ev.finality.status === "FINL";
    const rvsd = ev.finality.status === "RVSD";
    if (REJECTED.has(host.txStatus) && finl) {
      out.push({ rule: "SLE-045", level: "error", message: `pacs.002 status is ${host.txStatus} but the evidence says FINL` });
    } else if (REJECTED.has(host.txStatus) && rvsd) {
      out.push({ rule: "SLE-045", level: "pass", message: `pacs.002 ${host.txStatus} agrees with finality RVSD` });
    } else if (host.txStatus === "ACSC" || host.txStatus === "ACCC") {
      out.push({
        rule: "SLE-045",
        level: ev.finality.status === "PROV" ? "warning" : "info",
        message: `pacs.002 ${host.txStatus} means an account entry completed. It is not a finality basis. The evidence says ${ev.finality.status} on ${(ev.finality.basis ?? []).join("+") || "no basis"}.`,
      });
    } else {
      out.push({ rule: "SLE-045", level: "info", message: `pacs.002 status is ${host.txStatus}; evidence finality is ${ev.finality.status}` });
    }
  }

  if (host.entryStatus) {
    const level = host.entryStatus === "BOOK" || ev.finality.status !== "FINL" ? "info" : "warning";
    out.push({
      rule: "SLE-046",
      level,
      message: `entry status ${host.entryStatus}. A booked entry is not, by itself, final settlement.`,
    });
  }

  if (host.entryAmount && (host.transactionsInEntry ?? 1) > 1) {
    out.push({ rule: "SLE-046", level: "info", message: "the entry contains several transactions, so the entry amount was not compared with this one leg" });
  } else if (host.entryAmount) {
    if (host.entryAmount.currency === ev.amount.currency && !decimalEquals(host.entryAmount.value, ev.amount.value)) {
      out.push({ rule: "SLE-046", level: "error", message: `reporting amount ${host.entryAmount.value} ${host.entryAmount.currency} differs from evidence ${ev.amount.value}` });
    } else if (host.entryAmount.currency === ev.amount.currency) {
      out.push({ rule: "SLE-046", level: "pass", message: `reporting amount matches ${ev.amount.value} ${ev.amount.currency}` });
    }
  }

  if (host.entryValueDate && host.entryValueDate !== ev.valueDate) {
    out.push({ rule: "SLE-046", level: "warning", message: `reporting value date ${host.entryValueDate} differs from evidence ${ev.valueDate}` });
  }

  if (host.accountServicerRef) {
    const refId = ev.ledgerTransaction.id.toLowerCase().replace(/^0x/, "");
    const short = host.accountServicerRef.toLowerCase().replace(/^0x/, "");
    if (refId.startsWith(short) && short.length < refId.length) {
      out.push({
        rule: "SLE-047",
        level: "info",
        message: `AcctSvcrRef holds ${short.length} characters of the ledger reference. The field is limited to 35, which is why the ledger reference is carried in full in the evidence.`,
      });
    } else if (short !== refId) {
      out.push({ rule: "SLE-047", level: "warning", message: `AcctSvcrRef ${host.accountServicerRef} does not match ledger transaction ${ev.ledgerTransaction.id}` });
    } else {
      out.push({ rule: "SLE-047", level: "pass", message: "AcctSvcrRef matches the ledger transaction reference" });
    }
  }
  return out;
}
