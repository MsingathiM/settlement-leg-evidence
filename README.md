# Settlement leg evidence

Site: <https://msingathim.github.io/settlement-leg-evidence/>

[![tests](https://github.com/MsingathiM/settlement-leg-evidence/actions/workflows/test.yml/badge.svg)](https://github.com/MsingathiM/settlement-leg-evidence/actions/workflows/test.yml)

Author: **Msingathi Majola**

A payment instruction says who should be paid and how much. It does not say how the money moved, or whether that movement is final. This repository is a draft, instrument-neutral record for that fact, a checker for one instruction and one settlement transaction, and a draft ISO 20022 change request. The request is marked **DRAFT: NOT SUBMITTED**. Nothing here has been sent to ISO, to Swift, or to anyone else.

## Quick start

Node.js 20 or newer. No API keys.

```bash
npm install
npm test
npm run examples
npm run demo:live
```

`npm test` runs the suite offline. `npm run examples` checks every sample the same way. `npm run demo:live` reads four pinned public transactions (Ethereum USDC, Solana USDC, Ethereum USDT, Tron USDT). That needs a network. The payment messages around those transfers are fictional. The chain facts are public.

Check one instruction against one evidence record:

```bash
npm run build
node dist/src/cli.js \
  --instruction examples/eurc-ethereum/instruction.xml \
  --evidence examples/eurc-ethereum/evidence.xml
```

Add `--on-chain` to read the named transaction. Add `--json` for a machine-readable report. A public endpoint can be replaced with `--rpc eip155:1=https://your-ethereum-node` or with `SLE_RPC_ETHEREUM`, `SLE_RPC_BASE`, `SLE_RPC_SOLANA` and `SLE_RPC_TRON`.

Exit code 0 means no errors. Warnings do not fail the run. Exit code 1 means a failed check. Exit code 2 means the command was incomplete.

## Supported chains and assets

Chains and assets are pluggable. The rows below are the built-in registry, copied from the issuers' own pages. Any other token is checked if the record gives its CAIP-19 id and its decimals. Any other Ethereum, Solana or Tron chain is checked if you pass `--rpc`. The checker reads one transaction. It does not watch an account, and it does not build a statement.

| Chain | Assets |
|---|---|
| Ethereum (`eip155:1`) | USDC, EURC, USDT, PYUSD |
| Base (`eip155:8453`) | USDC, EURC |
| Solana | USDC, EURC, USDT, PYUSD |
| Tron (`tron:728126428`) | USDT |

All of those use 6 decimals. USDC and EURC are Circle's. USDT is Tether's. PYUSD is the PayPal USD token, which PayPal says is issued by Paxos. Addresses and sources are in [SPEC.md](SPEC.md).

## Tests

```bash
npm test
```

That is the command behind the badge at the top. It runs on every push and pull request.

## What this is

The evidence sits in the status and reporting messages (pacs.002, camt.054, and the camt.052 and camt.053 statements). It names a finality status, the basis for it, and the party who asserts it. The field list is in [SPEC.md](SPEC.md). The argument for the narrow scope is in [REVIEW.md](REVIEW.md). The draft request is in [CHANGE_REQUEST_DRAFT.md](CHANGE_REQUEST_DRAFT.md).

## Samples

| Folder | What you are looking at |
|---|---|
| `examples/usdc-ethereum` | 499 USDC. A real public Ethereum transfer from 12 Dec 2026, with a fictional pacs.008 that names no wallet |
| `examples/solana-usdc` | 100 USDC. A real public Solana transfer from 12 Dec 2026, with a fictional pacs.008 |
| `examples/usdt-ethereum` | 50 USDT. A real public Ethereum transfer from 12 Dec 2026, with a fictional pacs.008 |
| `examples/usdt-tron` | 4703 USDT. A real public Tron transfer from 12 Dec 2026, with a fictional pacs.008 |
| `examples/eurc-ethereum` | A pain.001 that names the wallet, and a camt.054 that carries the evidence. The transaction hash is invented |
| `examples/rtgs-t2` | A T2 payment, final because it is a designated system, reported in pacs.002 |
| `examples/swift-ledger` | A tokenised deposit that has moved and is not yet final |
| `examples/pontes` | Tokenised central-bank money, provisional until RTGS |

Every sample is marked as an example.

## What the checker will not do

It will not produce a camt.053 or a camt.054. It will not scan a chain for payments. It will not tell you that a payment is legally final. A pass means the record is internally consistent, agrees with the instruction, and, if you asked, agrees with that one transaction.

## Licence

[Apache-2.0](LICENSE). Copyright 2026 Msingathi Majola. This is not an ISO publication and it is not endorsed by ISO or by Swift.
