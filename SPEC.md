# Settlement leg evidence

Profile `sle/0.1`. Draft. This is not an ISO 20022 message, and it has not been submitted to the Registration Authority.

It is a proposed, instrument-neutral way to record, after the fact, how one payment obligation was settled and whether that settlement is final. It is written so that a resubmission of ISO 20022 change request 1627, or a market practice group, can reuse the core. It is not a competing product standard. The reasoning is in [REVIEW.md](REVIEW.md). The draft change request is in [CHANGE_REQUEST_DRAFT.md](CHANGE_REQUEST_DRAFT.md) and is marked not submitted.

## 1. The record, in one sentence

For the obligation identified by this UETR or EndToEndId: this instrument, on this ledger, in this asset, moved in this transaction, for this amount, at this time, and the reporting party asserts this finality status on this basis, having read it from this source.

## 2. Where it is carried

The evidence belongs in the messages that report what happened:

| Message | Where |
|---|---|
| pacs.002 | `TxInfAndSts/SplmtryData/Envlp/SttlmLegEvdnc` |
| camt.052, camt.053, camt.054 | `Ntry/NtryDtls/TxDtls/SplmtryData/Envlp/SttlmLegEvdnc` |

The instruction is not changed. pain.001, pacs.008 and pacs.009 keep their current fields. The evidence points at them by UETR and EndToEndId, which those messages already have.

`SupplementaryData` already exists on these messages. Using it needs no new message version. A community can carry `SttlmLegEvdnc` there bilaterally today. Registration of that structure, and later a proper component in the message, is what the draft change request asks for. Until then, anything in supplementary data is a private agreement, not part of the published standard.

## 3. What this profile does not do

- It does not generate account statements. camt.053 and camt.054 remain the statement and the notification. This profile is one block inside them.
- It does not watch an account, scan a range of blocks, or build a balance. The validator reads the one transaction named in the record.
- It does not decide legal finality. `FINL` is a claim, with a basis and an asserter. A chain check can confirm that a transfer is in a receipt. It cannot confirm that a court or a designated system would treat it as final.
- It is not limited to stablecoins. The same fields describe a tokenised deposit, tokenised central bank money, a conventional RTGS payment, and a book transfer.

## 4. Fields

JSON names are the profile. XML names are the tags inside `SttlmLegEvdnc`. "Reuse" means the type or the identifier already exists in ISO 20022 or in another ISO standard. "New" means no current element can hold it.

| JSON | XML | Required | Reuse or new |
|---|---|---|---|
| `profile` | `Prfl` | yes | fixed value `sle/0.1` |
| `example` | `Exmpl` | no | `true` on every sample in this repository |
| `evidenceId` | `EvdncId` | yes | new. 1–35 characters, so one record can point at another |
| `createdAt` | `CreDtTm` | yes | ISODateTime, the time this record was written |
| `instruction.uetr` | `InstrRef/UETR`, or the host message's `OrgnlUETR` / `Refs/UETR` | one of UETR or EndToEndId | UETR, UUIDv4. Do not repeat it in the envelope when the host message already has it |
| `instruction.endToEndId` | `InstrRef/EndToEndId` or the host's `OrgnlEndToEndId` / `Refs/EndToEndId` | one of the two | EndToEndId, Max35Text |
| `instruction.transactionId` | `InstrRef/TxId` | no | TxId, Max35Text |
| `instruction.instructionId` | `InstrRef/InstrId` | no | InstrId, Max35Text |
| `instruction.messageId` | `InstrRef/MsgId` or `OrgnlMsgId` | no | MsgId |
| `instruction.messageType` | `InstrRef/MsgTp` or `OrgnlMsgNmId` | no | for example `pacs.008.001.08` |
| `leg.sequence` | `Leg/Seq` | no | which leg, when funding, the interbank leg and redemption are separate |
| `leg.role` | `Leg/Role` | no | new code: `IBST`, `FUND`, `REDM`, `CUST` |
| `instrument.type` | `Instrm/Tp` | yes | new code. Not `SettlementMethod1Code`: INDA, INGA, COVE and CLRG say who settles, not what the asset is |
| `instrument.issuer` | `Instrm/Issr` | recommended for STBC, TDEP, CBTK | party: `Nm`, `LEI` (ISO 17442), `BICFI` |
| `instrument.regulatoryClassification` | `Instrm/RegnClssfctn` | no | free text, for example `e-money token` |
| `ledger.chainId` | `Ldgr/ChainId` | one ledger identifier | new. CAIP-2. `ClrSys` is 3 characters and cannot hold this |
| `ledger.dli` | `Ldgr/Dli` | one ledger identifier | ISO 24165 Digital Ledger Identifier. The identifier exists; the element in a payment message does not |
| `ledger.clearingSystem` | `Ldgr/ClrSys` | one ledger identifier, and required for RTGS | `ExternalCashClearingSystem1Code`, for example `TGT`, `FDW` |
| `ledger.proprietary` | `Ldgr/Prtry/Id`, `Ldgr/Prtry/Issr` | one ledger identifier | the proprietary-code pattern already used by `ClrSys/Prtry` |
| `ledger.name` | `Ldgr/Nm` | no | display name |
| `asset.dti` | `Asst/Dti` | one of DTI or token id, for a token | ISO 24165 DTI |
| `asset.tokenId` | `Asst/TknId` | one of the two, for a token | new. CAIP-19. A contract address does not fit `CashAccount/Id/Othr/Id` (Max34Text): an EVM address is 42 characters |
| `asset.symbol` | `Asst/Symb` | no | short name, for example `USDC` |
| `asset.referenceCurrency` | `Asst/RefCcy` | yes | ISO 4217. The currency the amount is expressed in |
| `asset.decimals` | `Asst/Dcmls` | no | how many base units make one token. USDC and EURC use 6 |
| `ledgerTransaction.id` | `LdgrTx/Id` | yes | new, up to 140 characters. `ClrSysRef` and `AcctSvcrRef` are Max35Text. An EVM hash is 66 characters with the `0x` prefix. A Solana signature is up to 88 |
| `ledgerTransaction.type` | `LdgrTx/Tp` | yes | `TXHS` (hash or signature) or `SREF` (a system reference, such as an RTGS reference) |
| `ledgerTransaction.eventIndex` | `LdgrTx/EvtIndx` | no | which log of this one transaction. On an EVM receipt this is the 0-based position in that transaction's logs, not the block log index |
| `ledgerTransaction.blockNumber` | `LdgrTx/BlckNb` | no | |
| `ledgerTransaction.blockHash` | `LdgrTx/BlckHash` | no | |
| `sender.address` | `Sndr/Adr` | no | up to 140 characters. Optional `Sndr/Ownr` is a party |
| `receiver.address` | `Rcvr/Adr` | recommended for a token | same. On Solana this is the wallet owner, not the token account |
| `amount` | `Amt` with `Ccy` | yes | `ActiveCurrencyAndAmount`: a decimal with at most 5 fraction digits, and an ISO 4217 currency. This is the settlement amount in the reference currency |
| `tokenQuantity` | `TknQty` | no | the token quantity, when it should be stated separately. If it differs from `amount`, par is not assumed |
| `valueDate` | `ValDt` | yes | ISODate. Same role as `IntrBkSttlmDt` and `ValDt` |
| `settlementDateTime` | `SttlmDtTm` | yes | ISODateTime with a UTC offset. A value date cannot carry the time the ledger recorded the transfer |
| `finality.status` | `Fnlty/Sts` | yes | new. See below. `ACSC` and `ACCC` are account-entry statuses. Their published definition says they are not financial information |
| `finality.basis` | `Fnlty/Bsis` | at least one when status is `FINL` | new, repeatable |
| `finality.asserter` | `Fnlty/Assrtr` | required for `FINL` and `PROV` | the party that asserts the status. This is not the evidence source, and it is not the attestor |
| `finality.finalityDateTime` | `Fnlty/FnltyDtTm` | no | when the status became true. Must not be earlier than `settlementDateTime` |
| `finality.confirmations` | `Fnlty/Conf` | required with basis `PRBL` | how many were observed when the record was written |
| `finality.requiredConfirmations` | `Fnlty/ReqdConf` | required with basis `PRBL` | the policy the asserter is applying |
| `finality.designatedSystem` | `Fnlty/DsgntSys/Nm`, `Authrty`, `Ref` | required with basis `LGDS` | the designated or recognised system, for example T2 |
| `finality.attestation` | `Fnlty/Attstn` | required with basis `OPAT` | `Attstr` (a party), `Ref`, `DtTm`. The attestor may be the operator. The asserter is who relies on that attestation |
| `finality.finalSettlementRef` | `Fnlty/FnlSttlmRef` | recommended when status is `PROV` | the `evidenceId` of the leg on which final settlement is expected. This tool does not fetch that other record |
| `referenceBinding.method` | `RefBdg/Mtd` | no | how the ledger transaction points back at the instruction |
| `referenceBinding.value` | `RefBdg/Val` | depends on the method | the UETR or EndToEndId, or the ledger's own reference |
| `evidenceSource.type` | `EvdncSrc/Tp` | yes | where the facts were read |
| `evidenceSource.provider` | `EvdncSrc/Prvdr` | no | endpoint, operator, or statement source. Up to 256 characters |
| `evidenceSource.retrievedAt` | `EvdncSrc/RtrvdDtTm` | recommended | when they were read |

A ledger is identified by at least one of `chainId`, `dli`, `clearingSystem` and `proprietary`. A token instrument (`STBC`, `TDEP`, `CBTK`) needs a DTI or a CAIP-19 token id. An RTGS leg needs `clearingSystem` or `proprietary`.

### Finality status

| Code | Meaning |
|---|---|
| `FINL` | Final on the stated basis: irrevocable and unconditional for that basis |
| `PROV` | Recorded, but final settlement happens elsewhere or later |
| `PEND` | Submitted, not yet recorded with the required certainty |
| `RVSD` | Reverted, failed, or dropped |
| `UNKN` | The reporting party cannot tell |

### Finality basis

| Code | Meaning |
|---|---|
| `LGDS` | Legal finality of a designated or recognised system (for example a system designated under the EU Settlement Finality Directive, or a funds transfer under US Regulation J) |
| `DTRM` | Deterministic consensus finality (a finalized checkpoint, a BFT commit) |
| `PRBL` | Probabilistic finality against a stated number of confirmations |
| `LAYR` | Inherited from an underlying ledger (a layer-2 batch finalized on layer 1) |
| `OPAT` | Attestation by the ledger operator or the instrument issuer |
| `BOOK` | Book entry on the account servicer's own books |
| `RULE` | A scheme rulebook or a bilateral agreement |

A provisional leg is a normal outcome, not a failure. Swift's shared ledger moves tokenised deposits and then completes final settlement through existing systems. In the Pontes pilot, finality of the payment leg is reached in T2, or when the cash token is redeemed. Both are `PROV` here, with `finalSettlementRef` pointing at the leg that will be final.

### Reference binding

| Code | Meaning |
|---|---|
| `MEMO` | An on-ledger memo carries the UETR or EndToEndId (for example the Solana memo program) |
| `CDSF` | The transaction data ends with the UTF-8 bytes of the UETR or EndToEndId |
| `ANON` | An authorisation nonce equals keccak256 of the UTF-8 UETR (for example ERC-3009) |
| `LREF` | The ledger or RTGS has its own reference field |
| `OFFL` | The ledger transaction carries no reference. This record is the only link |

`OFFL` is allowed and is reported as a warning. Many transfers on public chains will have no UETR in them. The link then rests on the asserter.

### Evidence source

`NODE` a ledger node, `XPLR` a block explorer, `OPER` the system operator, `ISSR` the instrument issuer, `ACSV` an account servicer statement, `SELF` the reporting party's own assertion. `SELF` is a warning.

### Instrument type

| Code | Meaning |
|---|---|
| `RTGS` | Central bank money in a conventional RTGS account (T2, Fedwire Funds) |
| `CBTK` | Tokenised central bank money (a Pontes cash token, a wholesale CBDC) |
| `TDEP` | A tokenised commercial bank deposit |
| `STBC` | A stablecoin or e-money token redeemable at par |
| `COBM` | Commercial bank money in an ordinary account |
| `OTHR` | Anything else, described bilaterally |

These codes are proposed. They are not in an ISO 20022 external code set.

## 5. Rules the validator applies

Errors fail the record. Warnings do not. The chain is not read unless `--on-chain` is set, and it is skipped when the record has already failed.

| Rule | What it checks |
|---|---|
| SLE-000 | The record has no errors. Reported only when that is true |
| SLE-001 | `profile` is `sle/0.1`. An example is labelled as one |
| SLE-002 | Required fields are present. `evidenceId` is 1–35 characters |
| SLE-003 | UETR or EndToEndId is present |
| SLE-004 | UETR is a lowercase UUIDv4 |
| SLE-005 | Reference fields fit Max35Text. `messageType`, if present, looks like pacs.008, pacs.009 or pain.001 |
| SLE-006 | Codes are in the lists above |
| SLE-007 | The ledger is identified, in the way the instrument requires |
| SLE-008 | `chainId` is CAIP-2 |
| SLE-009 | Currency is ISO 4217. A token has a DTI or a token id. Decimals are in range |
| SLE-010 | `tokenId` is CAIP-19 and is on `chainId`. Built-in assets (section 6) are checked against the issuer's contract or mint, including decimals |
| SLE-011 | The transaction reference fits the ledger: `0x` plus 64 hex on an EVM chain, base58 of 64–88 characters on Solana, 64 hex characters on Tron |
| SLE-012 | Addresses fit the ledger. A token leg with no receiver is a warning |
| SLE-013 | Amount is a positive decimal, at most 5 fraction digits, in the reference currency |
| SLE-014 | If `tokenQuantity` differs from `amount`, par is not assumed |
| SLE-015 | Dates parse. `createdAt` is not in the future. Finality time is not before settlement time |
| SLE-016 | `FINL` has a basis and an asserter. `PROV` has an asserter. `PRBL` has both confirmation counts, and a final claim is not below its own policy. `LGDS` names the system. `OPAT` has an attestor |
| SLE-017 | A token leg should name the issuer |
| SLE-018 | `MEMO` and `CDSF` bind the UETR or the EndToEndId. `ANON` needs a UETR. `OFFL` is a warning |
| SLE-019 | `SELF` is a warning. A missing retrieval time is a warning |
| SLE-020 | A LEI passes the ISO 17442 check digits. A BIC has the right shape |
| SLE-030 | The instruction file is one pacs.008, pacs.009 or pain.001 transaction |
| SLE-031 | The evidence file is one record, or one reporting message containing one `SttlmLegEvdnc` |
| SLE-040 | Instruction and evidence share a UETR or an EndToEndId, and do not disagree where both state one |
| SLE-041 | In the same currency, the amounts match. A different currency is a warning, because this profile carries no exchange rate |
| SLE-042 | Value date against `IntrBkSttlmDt` or `ReqdExctnDt` |
| SLE-043 | If the instruction itself names a ledger address, it must be the receiver. If it names none, that is reported and the recipient is left to the chain check |
| SLE-044 | Informational: an instruction settlement method such as INDA does not describe the token leg |
| SLE-045 | The reporting message's UETR and EndToEndId agree. `RJCT` contradicts `FINL`. `ACSC` and `ACCC` are reported as account-entry statuses, not as a finality basis. `ACSC` together with `PROV` is a warning, because the books can move before final settlement |
| SLE-046 | A camt entry amount matches when the entry holds one transaction. Entry status `BOOK` is not final settlement |
| SLE-047 | `AcctSvcrRef` is only 35 characters. A prefix of a longer ledger reference is reported as such, which is why the full reference lives in this profile |
| SLE-050 | Whether a chain check applies, and whether an endpoint is configured |
| SLE-051 | The named transaction exists and succeeded. A revert agrees with `RVSD` and contradicts `FINL` |
| SLE-052 | One transfer in that transaction matches the asset, the amount, and the sender and receiver where they are stated |
| SLE-053 | `MEMO`, `CDSF` or `ANON` is present in that transaction's data |
| SLE-054 | For `PRBL`, current confirmations meet the stated policy. For `DTRM` on an EVM chain, the block is within the `finalized` head. On Solana, `finalized` commitment is required for `FINL` on `DTRM` or `PRBL`. On Tron, `DTRM` means the transaction is on the solidity node. `LGDS`, `OPAT`, `RULE` and `BOOK` are not confirmed from a public ledger |
| SLE-059 | The chain check says what one transaction contains. It does not decide legal finality |

## 6. Checking a public chain

Chains and assets are pluggable. The checker reads one named transaction. It does not watch an account.

A built-in registry, `src/registry.ts`, lists contracts and mints copied from the issuers' own pages on 12 Dec 2026, with decimals read from the token itself the same day (those pages do not state decimals). Every row below is 6 decimals. Adding another built-in asset is one row in that file. A token that is not in the registry is still checked, if the record gives a CAIP-19 id and the decimals.

| Chain | CAIP-2 | Assets in the registry |
|---|---|---|
| Ethereum | `eip155:1` | USDC and EURC (Circle), USDT (Tether), PYUSD (Paxos, published by PayPal) |
| Base | `eip155:8453` | USDC and EURC (Circle) |
| Solana | `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp` | USDC and EURC (Circle), USDT (Tether), PYUSD (Paxos, published by PayPal) |
| Tron | `tron:728126428` | USDT (Tether) |

Ethereum and Solana are the chains this profile treats as first-class, because that is where most tokenised payment volume sits. Base was already in the registry. Tron is included because Tether publishes a USDT contract there and a keyless full node answers. The Tron id is the CAIP-2 draft namespace: the decimal form of `eth_chainId` `0x2b6653dc`.

Any other `eip155`, `solana` or `tron` chain is checked the same way if you pass `--rpc <chainId>=<url>`. A chain family other than those three needs a new reader, and until then the record is validated against the profile only.

Default endpoints, with no key:

| Chain | Endpoint | Override |
|---|---|---|
| Ethereum | `https://ethereum-rpc.publicnode.com` | `SLE_RPC_ETHEREUM` or `--rpc eip155:1=` |
| Base | `https://mainnet.base.org`, then `https://base-rpc.publicnode.com` | `SLE_RPC_BASE` |
| Solana | `https://api.mainnet-beta.solana.com`, then `https://solana-rpc.publicnode.com` | `SLE_RPC_SOLANA` |
| Tron | `https://api.trongrid.io`, then `https://tron-rpc.publicnode.com` | `SLE_RPC_TRON` |

The calls are, for that one transaction only: on an EVM chain, `eth_getTransactionReceipt`, `eth_getTransactionByHash`, `eth_blockNumber` and `eth_getBlockByNumber` with the tag `finalized`; on Solana, `getTransaction` for that signature; on Tron, `wallet/gettransactioninfobyid`, `wallet/getnowblock` and, when the basis is `DTRM`, `walletsolidity/gettransactioninfobyid`. There is no `eth_getLogs` over a range and no account history. Issuer pages: [Circle USDC](https://developers.circle.com/stablecoins/usdc-contract-addresses), [Circle EURC](https://developers.circle.com/stablecoins/eurc-contract-addresses), [Tether](https://tether.to/en/supported-protocols/), [PayPal USD](https://www.paypal.com/us/cshelp/article/what-is-paypal-usd-pyusd-help1005).

## 7. Samples

Every sample is marked as an example. The payment parties are fictional.

| Directory | What it shows |
|---|---|
| `examples/usdc-ethereum` | A fictional pacs.008 of 499 USDC, and a record of a real public Ethereum transaction for that amount, observed on 12 Dec 2026. The instruction names no wallet. Binding is `OFFL`. `npm run demo:live` reads this transaction |
| `examples/eurc-ethereum` | A fictional pain.001 whose creditor account is a wallet, and a camt.054 whose supplementary data carries the leg |
| `examples/rtgs-t2` | T2, `CLRG` / `TGT`, final on basis `LGDS`. The pacs.002 status is `ACSC`, and the record does not treat `ACSC` as the basis |
| `examples/swift-ledger` | A fictional tokenised deposit on a shared ledger. Status `PROV`, basis `OPAT`, pointing at `SLE-EX-RTGS-001` for final settlement. This is not a description of Swift's live service |
| `examples/pontes` | Fictional tokenised central bank money. Status `PROV`, basis `RULE`, because in the Pontes pilot finality is in T2 or on redemption. Not Pontes traffic |
| `examples/solana-usdc` | A fictional pacs.008 of 100 USDC, and a real public Solana transfer for that amount, observed on 12 Dec 2026. Binding is `OFFL`. Checked by `npm run demo:live` |
| `examples/usdt-ethereum` | A fictional pacs.008 of 50 USDT, and a real public Ethereum transfer, observed on 12 Dec 2026. Checked by `npm run demo:live` |
| `examples/usdt-tron` | A fictional pacs.008 of 4703 USDT, and a real public Tron transfer, observed on 12 Dec 2026. Checked by `npm run demo:live` |

Message versions in the samples (`pacs.008.001.08`, `pacs.009.001.08`, `pain.001.001.09`, `pacs.002.001.10`, `camt.054.001.08`) are the versions the parser recognises. They are not a claim that every community has migrated to that version. The samples are not certified against the ISO schemas.

## 8. Open points

- Whether the Registration Authority will accept an individual as submitter. The template describes an organisation, group, initiative or community.
- A sponsor. The template recommends one, and an unsponsored individual request will carry little weight next to CR 1627.
- Whether the SEG prefers the supplementary-data track, a component in the message, or a new message.
- The confirmation policy for `PRBL` is the asserter's. This profile does not pick a number for the market.
- `eventIndex` is defined as the position in the transaction's own logs. Ethereum's `logIndex` is the position in the block. Implementations must not confuse the two.
- Freedom to operate relative to nupont's patents on generating account statements from a chain. This validator does not generate statements. That is not a legal opinion.
