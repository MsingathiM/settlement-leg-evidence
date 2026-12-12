import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Ajv } from "ajv";
import { describe, expect, it } from "vitest";
import { main } from "../src/cli.js";
import { extractEvidence } from "../src/evidence-xml.js";
import { extractInstructions, readIsoDocument } from "../src/iso.js";
import { validate, validateFiles } from "../src/validate.js";

const ajv = new Ajv({ allErrors: true, strict: false });
const validateSchema = ajv.compile(JSON.parse(readFileSync("schema/settlement-leg-evidence.schema.json", "utf8")));

describe("examples", () => {
  const dirs = readdirSync("examples", { withFileTypes: true }).filter((d) => d.isDirectory());

  it.each(dirs.map((d) => d.name))("%s passes offline", async (name) => {
    const base = join("examples", name);
    const names = readdirSync(base);
    const report = await validateFiles({
      instructionPath: join(base, names.find((n) => n.startsWith("instruction"))!),
      evidencePath: join(base, names.find((n) => n.startsWith("evidence"))!),
    });
    const errors = report.findings.filter((f) => f.level === "error");
    expect(errors, JSON.stringify(errors, null, 2)).toEqual([]);
    expect(report.result).toBe("pass");
  });

  it("validates the JSON examples against the schema", () => {
    for (const file of [
      "examples/usdc-ethereum/evidence.json",
      "examples/solana-usdc/evidence.json",
      "examples/usdt-ethereum/evidence.json",
      "examples/usdt-tron/evidence.json",
    ]) {
      const data = JSON.parse(readFileSync(file, "utf8"));
      expect(validateSchema(data), JSON.stringify(validateSchema.errors)).toBe(true);
    }
  });

  it("reads the EURC leg from camt.054 and the T2 leg from pacs.002", () => {
    const eurc = extractEvidence(readFileSync("examples/eurc-ethereum/evidence.xml", "utf8"));
    expect(eurc).toHaveLength(1);
    expect(eurc[0]!.evidence.evidenceId).toBe("SLE-EX-EURC-001");
    expect(eurc[0]!.evidence.amount).toEqual({ value: "1000.00", currency: "EUR" });
    expect(eurc[0]!.evidence.instruction.uetr).toBe("3f1a0c2e-6b47-4d11-8a90-1c2d3e4f5a6b");
    expect(eurc[0]!.host.entryStatus).toBe("BOOK");

    const t2 = extractEvidence(readFileSync("examples/rtgs-t2/evidence.xml", "utf8"));
    expect(t2[0]!.evidence.finality.basis).toEqual(["LGDS"]);
    expect(t2[0]!.evidence.finality.asserter?.name).toBe("Example Bank NV");
    expect(t2[0]!.host.txStatus).toBe("ACSC");
  });

  it("fails when the instruction amount differs", async () => {
    const instruction = readFileSync("examples/usdc-ethereum/instruction.xml", "utf8").replace("499.00", "500.00");
    const evidence = JSON.parse(readFileSync("examples/usdc-ethereum/evidence.json", "utf8"));
    const report = await validate({ instructionXml: instruction, evidenceJson: evidence });
    expect(report.result).toBe("fail");
    expect(report.findings.some((f) => f.rule === "SLE-041" && f.level === "error")).toBe(true);
  });

  it("refuses a file with two transactions", async () => {
    const one = readFileSync("examples/usdc-ethereum/instruction.xml", "utf8");
    const doubled = one.replace("</FIToFICstmrCdtTrf>", `${one.match(/<CdtTrfTxInf>[\s\S]*<\/CdtTrfTxInf>/)![0]}</FIToFICstmrCdtTrf>`);
    const report = await validate({
      instructionXml: doubled,
      evidenceJson: JSON.parse(readFileSync("examples/usdc-ethereum/evidence.json", "utf8")),
    });
    expect(report.findings.some((f) => f.rule === "SLE-030")).toBe(true);
  });

  it("reads one pacs.009 financial institution transfer", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.009.001.08"><FICdtTrf>
        <GrpHdr><MsgId>EX-COV-1</MsgId><CreDtTm>2026-12-11T10:00:00Z</CreDtTm><NbOfTxs>1</NbOfTxs>
          <SttlmInf><SttlmMtd>INDA</SttlmMtd></SttlmInf></GrpHdr>
        <CdtTrfTxInf>
          <PmtId><EndToEndId>EX-COV</EndToEndId><UETR>a1b2c3d4-e5f6-4789-a012-3456789abcde</UETR></PmtId>
          <IntrBkSttlmAmt Ccy="EUR">10.00</IntrBkSttlmAmt>
          <Dbtr><FinInstnId><BICFI>EXMPNL2AXXX</BICFI></FinInstnId></Dbtr>
          <Cdtr><FinInstnId><BICFI>EXMPDEFFXXX</BICFI></FinInstnId></Cdtr>
        </CdtTrfTxInf>
      </FICdtTrf></Document>`;
    const txs = extractInstructions(readIsoDocument(xml));
    expect(txs).toHaveLength(1);
    expect(txs[0]!.family).toBe("pacs.009");
    expect(txs[0]!.amount).toEqual({ value: "10.00", currency: "EUR" });
    expect(txs[0]!.debtorAgentBic).toBe("EXMPNL2AXXX");
  });

  it("runs from the command line", async () => {
    const code = await main(["--instruction", "examples/rtgs-t2/instruction.xml", "--evidence", "examples/rtgs-t2/evidence.xml", "--json"]);
    expect(code).toBe(0);
    expect(await main(["--help"])).toBe(0);
    expect(await main([])).toBe(2);
  });
});
