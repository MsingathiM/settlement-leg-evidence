# REVIEW: Red-team of the "settlement leg evidence" idea

Reviewer's position: sceptical by default. Every claim from the earlier research was re-checked against a primary or near-primary source on 12 December 2026. Where only secondary sources were available, this is stated.

## Verdict: PROCEED WITH CHANGES

The underlying need is real and documented. The framing "an unowned gap that a solo founder can own" is wrong, and building on that framing would fail. The idea survives if it is re-scoped as follows:

1. **Contribute, don't own.** Tempo's rejected request (CR 1627) is officially "expected to be resubmitted", it was drafted with input from Swift, Standard Chartered and ANZ, and Swift is the submitting organisation that writes any approved change to the payments messages. Msi cannot out-muscle that. What he can do is publish the cleanest *instrument-neutral evidence core* that any resubmission, market practice group or vendor can reuse, and be visibly right about it in public.
2. **Narrow the scope to evidence after the fact.** Put the settlement evidence into the status and reporting messages (pacs.002, camt.052/053/054), not into the instruction (pain.001/pacs.008). Reuse existing elements wherever possible, and add new external code sets and one reusable component. This addresses the committee's stated objections (scope too broad, duplication, wrong place).
3. **Treat it as a reputation asset first and a business second.** The direct product market is thin and slow: the earliest possible publication of a change filed by 31 May 2027 is spring 2028, and bank adoption comes later. Realistic near-term money comes from consulting and contracting that this public work makes possible. Hosted validation is an option to keep open, not a plan to bet on.

The top three reasons are expanded at the end of this document. The profile, the validator and the draft change request in this repository follow the re-scope above. Nothing has been submitted.

---

## 1. Claim-by-claim fact check

| # | Claim | Finding | Source |
|---|---|---|---|
| 1 | ISO's payments standards evaluation group rejected Tempo's stablecoin-only proposal on 7 Jul 2026 | **Verified.** CR 1627, submitter "Tempo Labs Inc, with input from Swift, Standard Chartered, and ANZ", messages pacs.002/008/009, camt.052-054, pain.001/002, received 01-Jun-2026, status Rejected, status date 07-Jul-2026, submitting organisation "Swift, ISTH". | [ISO 20022 catalogue of change requests](https://www.iso20022.org/catalogue-message-definitions-change-requests) (primary) |
| 2 | The committee "wants an instrument-neutral answer" | **Partly true; this is an interpretation.** The recorded reasons were four: scope too broad without impact analysis; it "would prefer a broader digital asset strategy rather than focusing on stablecoins only"; parts duplicate existing ISO functions; some members questioned whether payment messages are the right place. In October 2026 the SEG described it as "rejected but expected to be resubmitted". "Instrument-neutral" is a fair reading of reason 2, but reasons 1, 3 and 4 matter just as much, and reason 4 cuts against putting anything into pacs.008. | [Enterprise Onchain tracker](https://www.enterpriseonchain.com/iso-20022-digital-assets) and [article, 23 Nov 2026](https://www.enterpriseonchain.com/p/iso-20022-shaping-stablecoin-payments) (secondary, quoting the CR v2 document; the CR document itself was not downloadable from this environment) |
| 3 | Anyone using the standard can file a change request | **Partly true.** The procedures say "actual or potential users of ISO 20022 message definitions, or their representatives". But the template defines the submitter as "the company, organization, group, initiative or community", and every submitter visible in the catalogue is an organisation. Whether the RA accepts a private individual as submitter is **unverified**. The template also "highly recommend[s]" sponsors. | [Maintenance process](https://www.iso20022.org/iso-20022-standard-maintenance-process); [Registration procedures, March 2026, §2.1.1](https://www.iso20022.org/sites/default/files/media/file/ISO20022RegistrationProcedures.pdf); [CR template text as reproduced in a published CR](https://www.iso20022.org/milestone/23681/download) |
| 4 | The yearly cutoff for the next cycle is 1 Jun 2027 | **Verified, with a nuance.** CRs must be received by the RA "prior to June 1", so in practice by **31 May 2027**. The SEG decides by 7 July. Approved changes go to the submitting organisation (Swift, for payments), which writes a Maintenance Change Request; new versions are published around April–May of the following year (spring 2028). | Same sources as #3; [CAMReader on the 2026/27 cycle](https://camreader.com/updates/iso-20022-change-requests-2027) for actual timings (MCR 277 took 210 days from receipt to publication) |
| 5 | Swift is the ISO 20022 Registration Authority and runs its own ledger | **Verified.** iso20022.org is operated by Swift as the RA. Swift's shared ledger was declared ready for initial use on 9 Jul 2026 with 17 banks, for tokenised deposits, "before completing final settlement through existing systems". It is built on Hyperledger Besu (EVM). | [Swift press release, 9 Jul 2026](https://www.swift.com/about-us/media-centre/press-releases/swifts-blockchain-ledger-ready-use-17-banks-set-pioneer-tokenised-cross-border-payments-trusted-global-infrastructure); [Swift MVP note, 30 Mar 2026](https://www.swift.com/insights/news/swifts-blockchain-based-shared-ledger-progresses-mvp-implementation) |
| 6 | ECB Pontes settles DLT transactions in central bank money | **Verified, with a finality caveat.** Pontes went live on 21 Sep 2026 with 18 early adopters, and had 34 participants by Dec 2026. In the pilot, "settlement finality of the payment leg is attained once a transaction is completed within T2, or once cash tokens are redeemed". On-DLT finality is planned for mid-2027, and 24/7 operation for 2028. | [ECB press release, 21 Sep 2026](https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr260921~e754847a7b.en.html); [Pontes pilot slides, OMG 24 Sep 2026](https://www.ecb.europa.eu/paym/groups/pdf/omg/2026/260924/2026-09-24_Item_5_Pontes_Pilot_Initial_Launch_Overview_ECB_DGMIP.pdf); [The Paypers, 11 Dec 2026](https://thepaypers.com/regulations/news/ecb-sets-may-2027-testing-for-pontes-as-participants-reach-34) |
| 7 | Qivalis bank-consortium euro stablecoin EURqi | **Verified.** 37 banks in 15 countries; DNB e-money licence since 13 Oct 2026; EURqi phased rollout on Ethereum to selected partners from 8 Dec 2026; public listings planned for early 2027. Amsterdam-based, which is relevant for Msi. | [Qivalis press release, 8 Dec 2026](https://qivalis.eu/press/news/qivalis-begins-phased-rollout-of-its-euro-denominated-e-money-token); [fact sheet](https://qivalis.eu/media/pages/press/b449e4d9b6-1796654135/fact-sheet_qivalis_dec-2026.pdf) |
| 8 | nupont (Berlin) has patented on-chain to ISO 20022 records | **Verified.** EP 4 325 416 B1 and US 12,462,296 B2 ("generating account statements from blockchain data"), plus a pending divisional, EP 4 723 020 A2. Its product sends camt.054 intraday and camt.053 end-of-day messages, and signs via the bank's own HSM (ERC-3009 / EIP-712). | [nupont for banks](https://nupont.io/banks/); [EP 4723020 A2](https://data.epo.org/publication-server/rest/v1.2/patents/EP4723020NWA2/document.html); [US12462296B2](https://patents.google.com/patent/US12462296B2) |
| 9 | Circle Mint issues daily camt.053 statements | **Verified.** camt.053.001.13, USDC and EURC, delivered by 06:00 UTC. The token identifier goes in a **proprietary** `SplmtryData/CircleTxn/Token` block, and the amount currency is `USD`/`EUR`. | [Circle docs](https://developers.circle.com/circle-mint/references/camt053-statements) |
| 10 | Stablefloe | **Verified.** Read-only wallet-to-camt.053/054/MT940 statements for EURC, EURCV and USDC on Ethereum, Base, Polygon, Arbitrum and Solana. It puts the full wallet address in `Acct/Nm` (because `Othr/Id` is limited to 34 characters) and the transaction hash in free-text `RmtInf/Ustrd`. | [Stablefloe commented camt.053](https://stablefloe.com/en/camt053-stablecoin-statement) |
| 11 | Tempo | **Verified as an actor.** It is a payments chain with deterministic (BFT) finality, and its CR proposed `ONCH` as a settlement method plus wallets, chain, token/DTI, issuer and regulator, a fee cap, the transaction hash and a finality status across eight messages. | Sources in #2; [Tempo consensus docs](https://tempo.com/developers/docs/protocol/blockspace/consensus) |

**Two things the earlier research missed:**

- **The supplementary-data route runs outside the yearly cycle.** A change request that proposes using the existing `SupplementaryData` component "is managed independently as soon as submitted". If the SEG approves it, the structure is developed and registered by the RA "outside of any maintenance cycle". The SEG must first check whether the information could be agreed globally inside the message itself. (Procedures §1.1.3.2, §2.1 "maintenance by message extension", §2.1.2.)
- **A rival model exists.** RA 292, "Secure Tokenised Asset Transfer" by Digital Transfer Solutions Ltd, proposes nine new messages for self-custodied transfers with no accounts. It is with the RMG, and its next step was due on 23 Nov 2026. It is a reminder that the committee will be asked to cover bank-custodied *and* self-custodied models.

## 2. Is the gap real?

**Yes, narrowly defined.** There is no published, instrument-neutral way in ISO 20022 *payments* messages to say, in structured fields, "the obligation identified by this UETR/EndToEndId was settled on ledger L, in asset A, by ledger transaction T, and that settlement is final on basis B as of time t, according to source S". The evidence for this:

1. **The committee said so implicitly.** It rejected a stablecoin-only design and asked for a broader strategy. Nothing in the payments catalogue since then fills the gap. On the securities side, generic wording won: CR 003059 introduced a generic "Digital Cash Settlement System" code instead of "E-Money Token Cash System", and CR 003206 was renamed to "Blocked pending account servicer validation" with the instruction "Avoid DLT-specific wording".
2. **Practitioners use incompatible workarounds.** Circle uses a proprietary supplementary-data block. Stablefloe uses free-text remittance info and the account name. nupont uses its own camt.054/053 mapping. A bank receiving all three has to write three parsers.
3. **The existing fields don't fit.** A 0x-prefixed EVM transaction hash is 66 characters and a Solana signature is up to 88. `ClrSysRef`, `AcctSvcrRef`, `EndToEndId` and proprietary references are all `Max35Text`, and `CashAccount/Id/Othr/Id` is `Max34Text`, too short for a 42-character EVM address. The only places long enough are free-text fields.
4. **Finality has no home, and it is the field that matters most.** The existing statuses `ACSC` and `ACCC` say "settlement completed" on the debtor or creditor account, and the code definition itself warns that the status "is provided for transaction status reasons, not for financial information". Nothing says *why* the settlement is final, or whether it is final at all. For two of the five instruments in scope, the ledger movement is explicitly **not** final settlement:
   - Swift's ledger moves tokenised deposits "before completing final settlement through existing systems".
   - In the Pontes pilot, finality comes from T2 or redemption of the cash token.

   Meanwhile, the EU's proposed Settlement Finality Regulation (COM(2025) 941; EP report A10-0345/2026 of 10 Dec 2026) would let ledger-based designated systems use "deterministic, probabilistic or layered finality models", with ESMA and EBA technical standards to follow. An evidence record that says "final, because X" fits where the law is heading.

**Is it unowned? No.** It is *contested*:

| Actor | What they cover | What they don't |
|---|---|---|
| Tempo (CR 1627) | Full stablecoin-leg field set across 8 messages | Stablecoin-only; rejected; resubmission expected, probably broadened |
| Swift | RA operator; submitting organisation for payments messages; runs a ledger; IBM ships an ISO 20022 adapter for it | No public instrument-neutral evidence profile; its ledger's ISO usage rules sit in member-only MyStandards |
| SMPG Digital Asset Task Force | Securities: DCSS place of settlement, EMT quantity by DTI (approved for SR2026, go-live 12 Jun 2027) | Not payments messages |
| ISO 24165 (DTI/DLI, 2nd edition 2025) | Token and ledger identifiers | Not settlement or finality evidence |
| CPMI | Principles: settlement must be final with a clear legal point, and ledger state must not diverge from legal finality ([2023 stablecoin report §1.5](https://www.bis.org/publications/considerations-use-stablecoin-arrangements-cross-border-payments.pdf); [Oct 2026 report](https://www.bis.org/publications/roles-central-banks-and-central-bank-money-evolving-payment-system.pdf)) | No data standard; CPMI ISO harmonisation requirements are explicitly not regulatory requirements |
| ECB / Pontes / Appia | Settlement service and its own interface specifications | Not a cross-instrument reporting standard |
| EPC | Opinion pieces on stablecoins and tokenised deposits | No rulebook or ISO guidance for on-ledger settlement |
| nupont, Stablefloe, Circle | Proprietary camt mappings for their own flows | Each is different; none is neutral; none expresses finality basis |

## 3. Who would buy, realistically

Ranked by likelihood of paying a solo founder:

1. **Stablecoin issuers and their bank partners integrating with core banking (best near-term fit).** Example: Qivalis partners integrating EURqi "end to end into their systems" during the phased rollout. Their pain is reconciliation and ISO-compatible reporting. They might pay for a short integration engagement or a reference validator, not for a licence. Caveat: Circle already builds this in-house, and nupont and Stablefloe already sell statements.
2. **Corporate treasury and TMS/ERP vendors.** They want *one* format instead of three. They will adopt a free open profile, but rarely pay for one. The value to Msi is citation and inbound leads.
3. **Bank payments operations at tokenised-deposit issuers** (Kinexys/JPM, Citi Token Services, HSBC, and the 17 Swift-ledger banks). They have the most need and the least willingness to buy from a solo founder; they build in-house or wait for Swift. They are reachable as *employers or contracting clients*, not product buyers.
4. **Auditors and assurance providers.** "Proof that this payment settled, and was final" is an audit evidence question. The need is plausible but the sales cycle is long. Worth one write-up aimed at them, not a product.
5. **Regulators and FMIs.** They don't buy, but citations from them (for example in Pontes or ESMA/EBA finality technical standards consultations) are the strongest credibility signal Msi could get.

**How a solo founder sells it:** inbound only.

- **Open source pulled in by engineers.** The validator must be useful on its own: "paste a pacs.008 and a transaction hash, get a pass/fail with reasons". Engineers at issuers, banks and vendors try it, and some open issues.
- **The standards process as a stage.** File (or co-file) the change request; publish the CR, the mapping and the SEG's response; comment publicly on the resubmitted CR 1627. Every SEG member and market practice group reads the catalogue.
- **Paid offers, in order of realism:** (a) consulting and contracting on ISO 20022 plus tokenised settlement integration, where Msi's ten years in core banking is the actual product; (b) paid support or customisation of the validator for a specific issuer or bank; (c) hosted validation or a conformance badge, only if a market practice group or issuer adopts the profile.

## 4. What could kill it

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Tempo/Swift resubmit a broadened, instrument-neutral CR before 1 Jun 2027 and the SEG adopts it | High | High: Msi's CR becomes redundant | Design the profile as a reusable *core* that a resubmission can adopt. Publish early. Aim to be cited or co-sponsored, not to compete. Success can mean "my mapping is in their CR". |
| Swift, as submitting organisation, designs the final elements its own way | High | Medium | Expected, and acceptable for a reputation play. Keep the profile mappable to whatever ships, and update the validator to match. |
| An individual submitter is rejected as invalid, or carries no weight | Medium | Medium | Find at least one organisational sponsor or co-submitter (for example a national payments market practice group or user group, an issuer, or a TMS vendor), or submit through a one-person company. Confirm the RA's position before submitting (open question for Msi). |
| The SEG decides payment messages are the wrong place and asks for new messages (business justification route) | Medium | Medium | The profile is already a standalone record. The fallback is a registered SupplementaryData structure, or a business justification with a sponsor acting as submitting organisation. |
| Patent conflict with nupont (block-indexing to account statements) | Low–Medium | High if hit | The validator only *verifies one claimed transaction* against an instruction; it does not monitor blocks or generate account statements or balances. Keep it that way, and get a freedom-to-operate opinion before any hosted product. Not legal advice. |
| Timeline: publication spring 2028 at the earliest, Swift deferred payments SR2026 changes, banks implement later | Certain | Revenue is years away | This is why the plan is reputation first and consulting revenue now. |
| Legal meaning of "finality" is contested; a standard field could be read as a legal assertion | Medium | Medium | The profile records *status + basis + who asserts it + evidence source*, never a bare yes/no. The validator reports "consistent with on-chain data", never "legally final". |
| Data protection and confidentiality of wallet addresses and hashes in messages | Low–Medium | Medium | The profile assumes institutional (bank-custodied) addresses, makes sender/receiver optional where bilateral rules forbid them, and notes that public-chain data is linkable. |
| Low adoption: nobody uses the open validator | Medium | Medium | Keep it small, sharp and fast; ship samples for all five instrument types; write for bank ops people, not only crypto engineers. |

## 5. Changes required before building

1. **Reframe the pitch** from "own an unowned gap" to "a neutral evidence core for an open, public standards question".
2. **Scope the CR to evidence in reporting messages** (pacs.002, camt.052/053/054). Do not change pain.001/pacs.008; reference them by UETR/EndToEndId only.
3. **Maximise reuse** of UETR, EndToEndId, IntrBkSttlmAmt, IntrBkSttlmDt, ClrSys, ValDt/BookgDt, ACSC/ACCC, ISO 24165 DTI/DLI and CAIP-2/CAIP-19 chain and asset IDs. Propose new things only where length or semantics make reuse impossible.
4. **Offer two tracks in one CR:** a registered SupplementaryData structure now (outside the cycle), and a proper message component in the next yearly cycle.
5. **Make finality the centrepiece:** status, basis (legal designation, deterministic, probabilistic, layered, operator attestation, book entry), asserting party and evidence source.
6. **Avoid the nupont claim space:** single-transaction verification only; no statement generation.
7. **Line up at least one sponsor** before submission. Submit by **31 May 2027**, ideally much earlier so the SEG has time to ask questions.

## 6. Top three reasons for the verdict

1. **The need is real and has public, checkable evidence, but strong players already contest it.** CR 1627 was rejected with a request for a broader strategy and is expected back. Three market players use three incompatible workarounds. Existing reference fields are too short for ledger hashes and addresses. Finality has no structured home, even though on-ledger movement is *not* final for the Swift ledger and the Pontes pilot. But Tempo and Swift will shape the answer, so Msi must position as the neutral contributor, not the owner.
2. **A narrow, reuse-first design answers exactly what the committee objected to.** Evidence goes in the reporting messages only; existing elements are reused; new external code sets are added; and a supplementary-data track can move outside the yearly cycle. This is a better-shaped answer than CR 1627, and it can be shown in public as a spec plus a working validator.
3. **The commercial upside is slow and thin, but the cost is low and the credibility value is high.** Publication is spring 2028 at the earliest, buyers mostly build in-house, and incumbents exist. That rules out a venture-style plan. It does not rule out a portfolio project that gets Msi cited in a standards process and hired or contracted by the issuers and banks integrating these rails.

### If the verdict had been "stop"

The closest idea that holds up on its own would be a public, neutral **ISO 20022 digital-settlement tracker plus a mapping cookbook**, showing how today's camt.053/054 and pacs.002 messages should carry ledger references under current rules. It needs no standards change. That work is folded into SPEC.md (the "carry it today" section) and the validator.
