# DRAFT: NOT SUBMITTED

This document has not been sent to the ISO 20022 Registration Authority, to any Standards Evaluation Group, or to anyone else. Do not send it until the submitter's contact details are filled in and the open points in [SPEC.md](SPEC.md) are resolved.

It follows the structure of the ISO 20022 change-request template: origin, related messages, description, purpose, urgency, business examples, and a section G that the submitter does not complete. That structure was taken from the maintenance-process page on iso20022.org and from a published change request (the participant-disclosure request at iso20022.org/milestone/23681/download). The official template file itself could not be downloaded in this environment, because a direct fetch of iso20022.org returned a maintenance page. Wording that the published template fixes, such as the note under section G, is kept. Nothing here is a filed request, and it has no CR number.

---

# CHANGE REQUEST FOR THE UPDATE OF ISO 20022 FINANCIAL REPOSITORY ITEMS

RA ID: not assigned. This draft has not been filed.

Note: the purpose of a change request is to ask for a change to an existing ISO 20022 message, or to another item of the ISO 20022 financial repository. Such requests are subject to the approval of the Standards Evaluation Group in charge of the message. Change requests are sent to iso20022ra@iso20022.org. A valid request received prior to 1 June is considered for the following yearly maintenance cycle, which publishes new message versions around April or May of the next year.

## A. Origin of the request

### A.1 Submitter

Msingathi Majola, acting as an individual, the Netherlands. He is a user of ISO 20022 payment messages through ten years of work on bank payment systems and core banking.

The published template describes the submitter as "the company, organization, group, initiative or community that submits the change request". The registration procedures invite "actual or potential users of ISO 20022 message definitions, or their representatives". Whether the Registration Authority will log a request from a private individual is not confirmed. This should be checked before the request is sent. If an individual is not accepted, the same text can be submitted by a one-person company or with an organisational co-submitter.

### A.2 Contact person

Name: Msingathi Majola

E-mail:

Telephone:

### A.3 Sponsors

None.

The template recommends that a submitter obtain support from further organisations, groups or communities, and name them here with a contact. That support is not claimed. Likely sponsors, none of whom have been asked, would be a national payments market practice group, an issuer that has to produce ISO-compatible reporting for a tokenised instrument, or a vendor of treasury or core-banking software. An unsponsored request will be read next to change request 1627, which was filed by Tempo Labs with input from Swift, Standard Chartered and ANZ, and for which Swift is the submitting organisation. A sponsor matters more than the drafting.

## B. Related messages

The component would be carried by:

- pacs.002 FIToFIPaymentStatusReport
- camt.052 BankToCustomerAccountReport
- camt.053 BankToCustomerStatement
- camt.054 BankToCustomerDebitCreditNotification

Only the latest version of each message can be maintained. The version current at the time of filing should be named then. The examples in this draft use pacs.002.001.10 and camt.054.001.08 as illustrations.

This request does not change pain.001, pain.002, pacs.008 or pacs.009. Those messages are the instruction. The evidence refers to them by the UETR and the EndToEndId they already carry.

The codes and the component belong on one form. Neither is useful alone. New external code sets normally follow the separate external-code template and its quarterly cycle. They are kept in this draft so the evaluation group sees one design. The group can split them.

## C. Description of the change request

Add one optional, reusable component, Settlement Leg Evidence, and the code sets it needs.

The component says, for one obligation: which instrument settled it, on which ledger, in which asset, by which transaction, for which amount, at which time, whether that settlement is final, on what basis, who asserts that, and where the facts were read. The field-by-field mapping, including which ISO elements are reused, is in [SPEC.md](SPEC.md) section 4. The proposed codes are in section 4 of that file. In short, the component contains:

- an evidence identifier (Max35Text)
- the instrument type (new external code: RTGS, CBTK, TDEP, STBC, COBM, OTHR), and the issuer as a party
- the ledger, by a CAIP-2 chain id, an ISO 24165 Digital Ledger Identifier, an existing cash-clearing-system code, or a proprietary identifier
- the asset, by an ISO 24165 Digital Token Identifier or a CAIP-19 token id, a symbol, the ISO 4217 reference currency, and the number of decimals
- the ledger transaction reference (up to 140 characters), its type (hash or system reference), and optionally the log index, block number and block hash
- sender and receiver ledger addresses (up to 140 characters), each with an optional owning party
- the settlement amount as an ActiveCurrencyAndAmount, and an optional token quantity
- the value date and the settlement date-time
- finality: status, one or more bases, the asserting party, and, where the basis needs them, a confirmation policy, a designated system, an attestation, or the identifier of the leg on which final settlement will occur
- how the ledger transaction refers back to the UETR or EndToEndId
- the evidence source

Two ways to carry it, in order:

1. **Supplementary data, as soon as the evaluation group agrees.** The messages already have `SupplementaryData`. The procedures allow a change request to use that component outside the yearly cycle, because it does not change the message definition. The structure would be the element `SttlmLegEvdnc` inside `SplmtryData/Envlp`, placed under `TxInfAndSts` in pacs.002 and under `Ntry/NtryDtls/TxDtls` in camt.052, camt.053 and camt.054. The UETR and EndToEndId stay in the host message (`OrgnlUETR`, `OrgnlEndToEndId`, `Refs/UETR`, `Refs/EndToEndId`) and are not duplicated when they are already there.

   Justification for using supplementary data, as the procedures require: the set of settlement instruments is still changing, and a component written around one of them would have to be reopened for the next. Change request 1627 showed the cost of doing that too early. A registered supplementary structure lets communities converge on one shape now, and it protects the rest of the user base from a message change until the content is stable. The evaluation group should still prefer a normal component if it considers the business use globally agreed. This draft asks the group to make that choice, and it does not assume the answer.

2. **The yearly cycle, once the shape is stable.** Add the same component as an optional element in those four messages, and register the code sets. No mandatory element changes. No multiplicity changes. The settlement amount in the underlying instruction stays mandatory.

### Why the component is instrument-neutral

Change request 1627, filed by Tempo Labs on 1 June 2026 and rejected by the Payments Standards Evaluation Group on 7 July 2026, asked for stablecoin settlement across eight messages, including a new settlement-method code `ONCH`. The group recorded that the scope was too broad, that parts duplicated existing functions, that some members doubted payment messages were the right place, and that it would prefer a broader digital-asset strategy rather than stablecoins only. In October 2026 the group described the request as rejected but expected to be resubmitted.

This draft is aimed at that broader answer, and it is deliberately smaller:

- It does not add `ONCH` or any other value to `SettlementMethod1Code`. Those codes say who settles (INDA, INGA, COVE, CLRG). The instrument is a different fact. A tokenised deposit, a central-bank token and an RTGS payment need the same evidence fields as a stablecoin: instrument, ledger, asset, transaction, amount, time, finality, basis, asserter, source.
- It does not put the evidence in the instruction. The instruction is created before settlement. pacs.002 and the camt reports are the messages that say what happened. Leaving pain.001 and pacs.008 untouched also avoids the validation-rule impact that made CR 1627 expensive, including its proposal to make the settlement amount optional.
- It reuses UETR, EndToEndId, ActiveCurrencyAndAmount, value date, the cash-clearing-system code, the party, and the ISO 24165 token and ledger identifiers. New elements are asked for only where a current element cannot hold the value. `AcctSvcrRef`, `ClrSysRef` and `EndToEndId` are Max35Text. An EVM transaction hash is 66 characters. A Solana signature is up to 88. `CashAccount/Id/Othr/Id` is Max34Text. An EVM address is 42 characters. Nothing in the published payment messages says why a settlement is final.
- `ACSC` and `ACCC` stay as they are. Their definition says they report an account entry for status purposes and are not financial information. They are not a finality basis. A provisional ledger movement can coexist with a booked account entry, which is how a shared ledger that settles finally elsewhere actually works.

The securities messages are already moving this way, with a generic digital-cash settlement system rather than a code per product (CR 003059) and with a digital token identifier for an e-money token used to pay for a security (CR 003117). This request does not reopen those messages. It asks for the equivalent fact on the payments reporting messages, in generic terms.

## D. Purpose of the change

A payment instruction says who is to be paid, how much, and why. When the settlement leg is a stablecoin transfer, a tokenised deposit, a tokenised central-bank balance, or an RTGS payment, the instruction does not say which of those happened, and it does not say whether the movement is final.

That gap is already being filled in incompatible ways. Circle Mint puts the token identifier in a proprietary supplementary-data block of camt.053. Other statement products put the transaction hash in remittance free text, or in an account-servicer reference that cannot hold it. A bank that receives all three writes three parsers. None of those approaches says whether the settlement is final, or who asserts it.

Finality is the field that matters. The published status codes do not carry a basis. Two live arrangements show why a bare "settled" is not enough. Swift's shared ledger, ready for initial use on 9 July 2026, orchestrates tokenised deposits and completes final settlement through existing systems. In the Eurosystem's Pontes pilot, launched on 21 September 2026, finality of the payment leg is reached when the transaction completes in T2, or when the cash token is redeemed. A record that can say "provisional, and here is the leg that will be final" matches both. A record that only says "on-chain" matches neither.

The users are payment operations and treasury at banks that issue or hold tokenised deposits, stablecoin issuers and their banks who have to report in ISO 20022, corporate treasury teams and the vendors of treasury systems, and auditors who have to see why a reported settlement is treated as final.

The benefit is one optional structure instead of a private mapping per network. Existing traffic is unchanged, because every new element is optional and no instruction message is modified. The cost of not doing it is that the private mappings harden. The next yearly publication of a request filed by 31 May 2027 is around April or May 2028, and bank adoption is later than that.

## E. Urgency of the request

The normal yearly cycle. The request should be received by the Registration Authority prior to 1 June 2027.

No unscheduled message release is asked for. The supplementary-data track is offered because the procedures already take that kind of request as it arrives, and because private formats are diverging now. If the evaluation group accepts the request for the yearly cycle, the timing proposed here is the ordinary one: evaluation by 7 July 2027, a maintenance change request from the submitting organisation (for these messages, Swift), and publication around April or May 2028. Implementation on networks is outside the registration procedures.

## F. Business examples

The payments in the examples are fictional, and they are marked as such in [examples/](examples/). Public Ethereum, Solana and Tron transactions are used as the ledger facts in four of the files. The payments around those transactions are fictional.

### F.1 Stablecoin between two banks, fiat at both ends

A customer instructs a euro payment (pain.001). The banks settle the interbank leg in EURC on Ethereum. The customer's message does not name the wallet or the hash. The debtor bank reports the leg in camt.054: instrument `STBC`, the EURC token id, the transaction hash, 1000.00 EUR, finality `FINL` on basis `PRBL` with the bank's own confirmation policy, asserted by the bank. The transaction data ends with the UETR (`CDSF`), so the hash can be tied to the instruction without a side agreement.

See `examples/eurc-ethereum`. `examples/usdc-ethereum` is the same shape for a USD leg, with a real public transaction and no reference on the ledger (`OFFL`), which the checker reports as a warning rather than inventing a link.

### F.2 Conventional RTGS

A pacs.008 with settlement method `CLRG` and clearing system `TGT`. The status report is pacs.002 with `TxSts` `ACSC`. The evidence says instrument `RTGS`, ledger `TGT`, a T2 reference, finality `FINL` on basis `LGDS`, designated system T2, asserted by the bank. `ACSC` is left as an account-entry status. It is not the basis.

See `examples/rtgs-t2`.

### F.3 Tokenised deposit, provisional

Two banks move a tokenised deposit on a shared ledger outside RTGS hours. pacs.002 reports `ACSP`. The evidence says instrument `TDEP`, status `PROV`, basis `OPAT` with the ledger operator as attestor and the bank as asserter, and `finalSettlementRef` pointing at the RTGS record that will be final. The ledger movement and the final settlement are different facts, and the messages can say both.

See `examples/swift-ledger`. The names in that file are placeholders. It is not a description of Swift's ledger or of any bank's token.

### F.4 Tokenised central bank money, provisional

A wholesale payment is recorded on a DLT platform and is final only when T2 settles it or the cash token is redeemed. camt.054 carries instrument `CBTK`, status `PROV`, basis `RULE`, and a reference to the pending T2 settlement.

See `examples/pontes`. This is not Pontes traffic.

A checker that implements the profile is in this repository. It parses one instruction and one evidence record, applies the rules in SPEC.md section 5, and can read the single named public-chain transaction. It does not produce statements.

## G. SEG/TSG recommendation

This section is not to be taken care of by the submitter of the change request. It will be completed in due time by the SEG(s) in charge of the related ISO 20022 messages or the TSG for changes to the Business Application Header.

Accept / reject:

Reason:

Target cycle, if accepted:

---

DRAFT: NOT SUBMITTED
