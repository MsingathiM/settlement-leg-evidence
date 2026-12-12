import { readFile } from "node:fs/promises";
import { verifyOnChain, JsonRpc, httpRpc } from "./chain.js";
import { extractEvidence } from "./evidence-xml.js";
import { extractInstructions, readIsoDocument } from "./iso.js";
import { matchHost, matchInstruction } from "./match.js";
import { Finding, PROFILE_VERSION, SettlementLegEvidence } from "./model.js";
import { validateProfile } from "./profile.js";

export interface Report {
  profile: string;
  result: "pass" | "fail";
  instruction?: {
    messageType: string;
    uetr?: string;
    endToEndId?: string;
    amount?: string;
    valueDate?: string;
  };
  evidence?: {
    evidenceId: string;
    instrument?: string;
    ledger?: string;
    transaction?: string;
    amount?: string;
    finality?: string;
    asserter?: string;
  };
  onChain: { checked: boolean };
  findings: Finding[];
}

export interface ValidateInput {
  instructionXml: string;
  evidenceJson?: unknown;
  evidenceXml?: string;
  onChain?: boolean;
  rpc?: JsonRpc;
  rpcOverrides?: Record<string, string>;
  now?: Date;
}

function fail(findings: Finding[]): Report {
  return { profile: PROFILE_VERSION, result: "fail", onChain: { checked: false }, findings };
}

export async function validate(input: ValidateInput): Promise<Report> {
  const findings: Finding[] = [];
  let instruction;
  try {
    const doc = readIsoDocument(input.instructionXml);
    const txs = extractInstructions(doc);
    if (txs.length !== 1) {
      return fail([{ rule: "SLE-030", level: "error", message: `the instruction file contains ${txs.length} transactions. This tool checks one transaction at a time.` }]);
    }
    instruction = txs[0];
  } catch (err) {
    return fail([{ rule: "SLE-030", level: "error", message: err instanceof Error ? err.message : String(err) }]);
  }

  let evidence: SettlementLegEvidence;
  let host;
  try {
    if (input.evidenceXml !== undefined) {
      const items = extractEvidence(input.evidenceXml);
      if (items.length !== 1) {
        return fail([{ rule: "SLE-031", level: "error", message: `the reporting message contains ${items.length} evidence records. This tool checks one leg at a time.` }]);
      }
      evidence = items[0]!.evidence;
      host = items[0]!.host;
    } else if (input.evidenceJson !== undefined) {
      evidence = input.evidenceJson as SettlementLegEvidence;
    } else {
      return fail([{ rule: "SLE-031", level: "error", message: "no evidence record was provided" }]);
    }
  } catch (err) {
    return fail([{ rule: "SLE-031", level: "error", message: err instanceof Error ? err.message : String(err) }]);
  }

  findings.push(...validateProfile(evidence, { now: input.now }));
  if (instruction) findings.push(...matchInstruction(instruction, evidence));
  if (host) findings.push(...matchHost(host, evidence));

  const broken = findings.some((f) => f.level === "error");
  let checked = false;
  if (input.onChain && broken) {
    findings.push({ rule: "SLE-050", level: "info", message: "on-chain check skipped because the record or the match already failed" });
  } else if (input.onChain) {
    checked = true;
    findings.push(...(await verifyOnChain(evidence, input.rpc ?? httpRpc, input.rpcOverrides ?? {})));
  }

  const asserter = evidence.finality?.asserter;
  return {
    profile: PROFILE_VERSION,
    result: findings.some((f) => f.level === "error") ? "fail" : "pass",
    instruction: instruction && {
      messageType: instruction.messageType,
      uetr: instruction.uetr,
      endToEndId: instruction.endToEndId,
      amount: instruction.amount ? `${instruction.amount.value} ${instruction.amount.currency}` : undefined,
      valueDate: instruction.date,
    },
    evidence: {
      evidenceId: evidence.evidenceId,
      instrument: evidence.instrument?.type,
      ledger: evidence.ledger?.chainId ?? evidence.ledger?.clearingSystem ?? evidence.ledger?.proprietary?.id,
      transaction: evidence.ledgerTransaction?.id,
      amount: evidence.amount ? `${evidence.amount.value} ${evidence.amount.currency}` : undefined,
      finality: evidence.finality ? `${evidence.finality.status} (${(evidence.finality.basis ?? []).join("+")})` : undefined,
      asserter: asserter?.name ?? asserter?.bic ?? asserter?.lei,
    },
    onChain: { checked },
    findings,
  };
}

export async function validateFiles(opts: {
  instructionPath: string;
  evidencePath: string;
  onChain?: boolean;
  rpcOverrides?: Record<string, string>;
  rpc?: JsonRpc;
  now?: Date;
}): Promise<Report> {
  const instructionXml = await readFile(opts.instructionPath, "utf8");
  const raw = await readFile(opts.evidencePath, "utf8");
  const xml = opts.evidencePath.endsWith(".xml") || raw.trimStart().startsWith("<");
  return validate({
    instructionXml,
    evidenceXml: xml ? raw : undefined,
    evidenceJson: xml ? undefined : JSON.parse(raw),
    onChain: opts.onChain,
    rpcOverrides: opts.rpcOverrides,
    rpc: opts.rpc,
    now: opts.now,
  });
}

export function formatReport(report: Report): string {
  const lines: string[] = [];
  lines.push(`${report.result.toUpperCase()}  ${report.profile}`);
  if (report.instruction) {
    lines.push(`instruction  ${report.instruction.messageType}  ${report.instruction.amount ?? ""}  ${report.instruction.uetr ?? report.instruction.endToEndId ?? ""}`.trim());
  }
  if (report.evidence) {
    lines.push(`evidence     ${report.evidence.evidenceId}  ${report.evidence.instrument ?? ""} on ${report.evidence.ledger ?? ""}  ${report.evidence.amount ?? ""}  ${report.evidence.finality ?? ""}`.replace(/ +/g, " ").trim());
    if (report.evidence.asserter) lines.push(`asserted by  ${report.evidence.asserter}`);
  }
  lines.push(`on-chain     ${report.onChain.checked ? "read" : "not read"}`);
  lines.push("");
  for (const f of report.findings) lines.push(`${f.level.padEnd(7)} ${f.rule}  ${f.message}`);
  return lines.join("\n");
}
