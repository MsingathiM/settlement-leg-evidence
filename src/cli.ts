import { pathToFileURL } from "node:url";
import { formatReport, validateFiles } from "./validate.js";

function usage(): string {
  return `Usage: sle-validate --instruction <pacs.008|pacs.009|pain.001> --evidence <record.json|pacs.002|camt.054> [--on-chain] [--rpc chainId=url] [--json]

Checks one payment instruction against one settlement-leg evidence record.
--on-chain reads the single named transaction from a public ledger. It does not scan an account and it does not produce a statement.`;
}

export async function main(argv: string[]): Promise<number> {
  const instruction = flag(argv, "--instruction");
  const evidence = flag(argv, "--evidence");
  if (argv.includes("--help") || !instruction || !evidence) {
    console.log(usage());
    return argv.includes("--help") ? 0 : 2;
  }
  const overrides: Record<string, string> = {};
  for (const value of flags(argv, "--rpc")) {
    const eq = value.indexOf("=");
    if (eq < 1) {
      console.error(`--rpc expects chainId=url, got ${value}`);
      return 2;
    }
    overrides[value.slice(0, eq)] = value.slice(eq + 1);
  }
  try {
    const report = await validateFiles({
      instructionPath: instruction,
      evidencePath: evidence,
      onChain: argv.includes("--on-chain"),
      rpcOverrides: overrides,
    });
    console.log(argv.includes("--json") ? JSON.stringify(report, null, 2) : formatReport(report));
    return report.result === "pass" ? 0 : 1;
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 1;
  }
}

function flag(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

function flags(argv: string[], name: string): string[] {
  const out: string[] = [];
  argv.forEach((arg, i) => {
    if (arg === name && argv[i + 1]) out.push(argv[i + 1]!);
  });
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
