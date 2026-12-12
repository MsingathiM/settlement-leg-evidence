import { formatReport, validateFiles } from "../src/validate.js";

const pairs: [string, string][] = [
  ["examples/usdc-ethereum/instruction.xml", "examples/usdc-ethereum/evidence.json"],
  ["examples/solana-usdc/instruction.xml", "examples/solana-usdc/evidence.json"],
  ["examples/usdt-ethereum/instruction.xml", "examples/usdt-ethereum/evidence.json"],
  ["examples/usdt-tron/instruction.xml", "examples/usdt-tron/evidence.json"],
];

let failed = false;
for (const [instructionPath, evidencePath] of pairs) {
  const report = await validateFiles({ instructionPath, evidencePath, onChain: true });
  console.log(`# ${evidencePath}`);
  console.log(formatReport(report));
  console.log("");
  if (report.result !== "pass") failed = true;
}
console.log("Each line above read one public transaction. No account was scanned and no statement was produced.");
process.exit(failed ? 1 : 0);
