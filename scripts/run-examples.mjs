import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { formatReport, validateFiles } from "../dist/src/validate.js";

const root = new URL("../examples/", import.meta.url);
const dirs = (await readdir(root, { withFileTypes: true })).filter((d) => d.isDirectory());
let failed = 0;
for (const dir of dirs) {
  const base = join(root.pathname, dir.name);
  const names = await readdir(base);
  const instruction = names.find((n) => n.startsWith("instruction"));
  const evidence = names.find((n) => n.startsWith("evidence"));
  if (!instruction || !evidence) continue;
  const report = await validateFiles({
    instructionPath: join(base, instruction),
    evidencePath: join(base, evidence),
  });
  const warnings = report.findings.filter((f) => f.level === "warning").length;
  console.log(`${report.result.toUpperCase()}  ${dir.name}  (${warnings} warning${warnings === 1 ? "" : "s"})`);
  if (report.result !== "pass") {
    failed += 1;
    console.log(formatReport(report));
  }
}
process.exit(failed === 0 ? 0 : 1);
