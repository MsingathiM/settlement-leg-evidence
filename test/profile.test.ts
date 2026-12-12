import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isValidLei, leiCheckDigits } from "../src/formats.js";
import { SettlementLegEvidence } from "../src/model.js";
import { validateProfile } from "../src/profile.js";

const NOW = new Date("2026-12-12T12:00:00Z");

function sample(): SettlementLegEvidence {
  return structuredClone(JSON.parse(readFileSync("examples/usdc-ethereum/evidence.json", "utf8")));
}

function errorRules(record: SettlementLegEvidence): string[] {
  return validateProfile(record, { now: NOW }).filter((f) => f.level === "error").map((f) => f.rule);
}

describe("profile", () => {
  it("accepts the pinned USDC example", () => {
    const findings = validateProfile(sample(), { now: NOW });
    expect(errorRules(sample())).toEqual([]);
    expect(findings.some((f) => f.rule === "SLE-016" && f.level === "pass" && f.message.includes("Example Bank NV"))).toBe(true);
    expect(findings.some((f) => f.rule === "SLE-018" && f.level === "warning")).toBe(true);
  });

  it("requires an asserter for a final claim", () => {
    const record = sample();
    delete record.finality.asserter;
    expect(errorRules(record)).toContain("SLE-016");
  });

  it("rejects a final claim whose confirmations are below the stated policy", () => {
    const record = sample();
    record.finality.confirmations = 2;
    record.finality.requiredConfirmations = 12;
    expect(errorRules(record)).toContain("SLE-016");
  });

  it("rejects a malformed UETR and a bad LEI", () => {
    const record = sample();
    record.instruction.uetr = "not-a-uetr";
    record.finality.asserter = { lei: "EXAMPLEBANK000000099" };
    const rules = errorRules(record);
    expect(rules).toContain("SLE-004");
    expect(rules).toContain("SLE-020");
    expect(isValidLei("EXAMPLEBANK000000014")).toBe(true);
    expect(leiCheckDigits("EXAMPLEBANK0000000")).toBe("14");
  });

  it("rejects a stablecoin leg with no asset identifier", () => {
    const record = sample();
    delete record.asset.tokenId;
    delete record.asset.dti;
    expect(errorRules(record)).toContain("SLE-009");
  });
});
