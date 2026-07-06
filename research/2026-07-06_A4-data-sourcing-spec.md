# A4: Data Sourcing Spec (v1) — Case Law + Statutes

**Date**: 2026-07-06
**Status**: Synthesis document — no new research performed. Consolidates and edits three same-day research passes (A1, A2, A3) into one spec intended as direct input to `/groundwork:design-architecture` for the data ingestion pipeline.
**Sources synthesized**:
- `2026-07-06_A1-courtlistener-cap-download.md` (English pass, most complete on license clause boundaries)
- `2026-07-06_A1-caselaw-download-mechanics.md` (Korean companion pass, same findings, first-run version)
- `2026-07-06_A2-tx-co-coverage-reconciliation.md` (coverage reconciliation, primary-source PDFs)
- `2026-07-06_A3-state-statute-sources.md` (statute sourcing)
- Referenced but not re-verified: `2026-07-05_P1-1_caselaw-db-license.md`, `product-definition/hero-workflows-wow-points.md` / `C17/raw/product-spec-legalcombo/hero-workflow-wow-moments.md` (honesty-about-gaps framing, §4 below)

---

## 1. Scope decision

**Recommendation: Texas-only case-law corpus for v1.** Colorado is excluded from v1 case law on data-quality grounds, per A2's reconciliation against official statistics:

| Metric | Texas | Colorado |
|---|---|---|
| Coverage vs. official opinion counts (same period) | 99–116% (parity or above, all 3 courts checked) | 2–4% of total Court of Appeals output (30–47% of published-only subset); 30–77% Supreme Court |
| Recency lag (as of 2026-07-06) | 4–17 days | 7 days (Supreme Court) / **194 days (~6.4 months)** (Court of Appeals) |
| Structural gaps | None found | 2023: 9 of 12 months return zero Court of Appeals records (scraper-outage pattern); ~92% of CO Court of Appeals volume is unpublished opinions and appears almost entirely absent from CourtListener |
| A2 verdict | Pilot-ready | Not launchable as-is |

**However — the statute corpus does not have the same completeness problem.** A3 found both Texas and Colorado statute text to be publicly available in bulk, unannotated, and public domain, with no coverage/recency reconciliation issue analogous to A2's case-law finding (the open items on the statute side are download-mechanics and licensing-confirmation gaps, not corpus-completeness gaps — see §3).

**This produces a scope asymmetry that the product/architecture team must resolve explicitly, not by default:**
- **Case law: Texas only** in v1.
- **Statutes: Texas + Colorado both viable** in v1, from a coverage standpoint alone.

Options to decide between, going into architecture design:
- (a) **Single-state v1** (Texas case law + Texas statutes only) — simplest, avoids shipping a product that answers Colorado statutory questions but cannot answer Colorado case-law questions from the same UI, which risks a confusing/inconsistent user-facing coverage story.
- (b) **Mixed-scope v1** (Texas case law + Colorado statutes, i.e., ship the wider statute footprint since it's low-risk) — requires the product to clearly and separately communicate per-jurisdiction, per-corpus-type coverage (e.g., "Colorado: statutes only, no case law") to avoid the misleading impression of full-state coverage.
- This decision has direct architecture implications (does the ingestion pipeline need per-corpus-type jurisdiction toggles independent of each other, or one combined per-state toggle — see REQ-8 in §5) and should be made explicitly before pipeline design, not left implicit.

---

## 2. Case law corpus (Texas, v1)

### 2.1 Source
- **Primary source**: CourtListener Bulk Data (Free Law Project)
  - Entry point: `https://www.courtlistener.com/help/api/bulk-data/` → 301 → `https://wiki.free.law/c/courtlistener/help/api/bulk-data/bulk-legal-data`
  - File storage (browsable S3 listing): `https://com-courtlistener-storage.s3-us-west-2.amazonaws.com/list.html?prefix=bulk-data/`
  - Format: **CSV**, UTF-8, header rows, generated via PostgreSQL `COPY TO` (literal relational-table dumps). No JSON/XML/SQL-dump bulk option.
  - Access: plain HTTPS / unsigned S3 request — **no account or API key required** for bulk files.

### 2.2 Tables needed (minimum for v1)
- **Courts** — court metadata (initial import)
- **Dockets** — case number / case name / high-level docket info
- **Opinion Clusters & Opinions** — full opinion text + metadata (**the core source data**)
- **Citations Map** — citation graph (needed if/when a citation-graph feature ships; optional for bare-minimum v1)
- Not needed for v1: Financial Disclosures, Judges, Oral Arguments, Parentheticals
- **Splitting**: bulk files are split **by database table, not by jurisdiction or date** — each file is a full snapshot, not a delta. Filtering to Texas courts (`tex` = Supreme Court, `texcrimapp` = Court of Criminal Appeals, `texapp` = combined code for all 14 intermediate Courts of Appeals — CourtListener does not expose per-district codes) must happen client-side after download, by filtering on court-ID columns in the Courts/Opinion-Clusters CSVs.
- **Open item**: exact column schema (which column holds full opinion text vs. HTML/XML markup) is not documented on the wiki page. The wiki points to the `freelawproject/courtlistener` codebase (`models.py`) or an HTTP `OPTIONS` request against the REST API. **Must be confirmed before ingestion engineering starts.**

### 2.3 Refresh cadence
- **Official bulk cadence: quarterly** — regenerated on the last day of March/June/September/December, beginning 3AM PST, taking "many hours" but generally completing before the next day. This is a hard ceiling: no daily/weekly bulk refresh option exists.
- **Note for later consideration**: if a higher-frequency refresh is ever wanted, the only path is CourtListener's live REST API (4–17 day lag, per A2's live measurements), which reopens the commercial-use licensing question below (§2.4) since the API's "no revenue-positive commercial product" restriction clause applies to **membership-based API access**, not to bulk files. Any design that calls the live API at runtime — even just to fill gaps between quarterly bulk drops — needs separate license sign-off from the bulk-file path.

### 2.4 License basis
- Bulk data files carry the **Public Domain Mark** ("free of known copyright restrictions"), per `wiki.free.law/c/courtlistener/help/api/bulk-data/bulk-legal-data`.
- The commercial-use restriction clause ("Membership-based API access may not be used to power a revenue-positive commercial product, service, or feature," and "internal tooling... [counts] as commercial use") is textually scoped, in Free Law Project's own published pages, to **"Membership-based API access"** — a separately documented product from Bulk Data. No such restriction clause appears on the bulk-data page itself.
- **Working conclusion (inference, not an affirmative carve-out)**: an architecture that downloads quarterly bulk CSVs, builds a local index, and never calls the CourtListener REST API at runtime is not textually covered by the commercial-use restriction. **This is not a confirmed legal position** — no FLP document explicitly states "bulk data has no commercial-use restriction, unlike the API." **Action item**: written confirmation from Free Law Project before commercial launch (see §6).
- A concrete commercial-data consulting channel exists if the free quarterly snapshots prove insufficient (custom extracts, faster refresh, formal agreement): `free.law/data-consulting/`, $170–750/hr for for-profit orgs. This is a fallback option, not a required gate for the base free-bulk-data use case.

### 2.5 Open item: Harvard CAP historical backfill
- Harvard's Caselaw Access Project (case.law) is officially archived (Harvard Library Innovation Lab, 2024-03-26): search/API discontinued, but Free Law Project states CAP's entire collection ("nearly nine million decisions") has already been folded into CourtListener's case-law collection.
- **Practical access channel today**: Hugging Face mirror `huggingface.co/datasets/free-law/Caselaw_Access_Project`, Parquet format, 38.1 GB, **CC0** license, ~6.6–6.7M decisions, ~360 years of coverage.
- **Caveat (load-bearing for a legal-research product)**: this Hugging Face copy is explicitly described on its own dataset card as "a processed and cleaned version created by Teraflop AI, which corrected OCR errors and improved text formatting from the original Harvard Law Library digitization" — i.e., it is a **third-party OCR re-derivation, not a byte-identical mirror** of Harvard's original export. CC0 licensing carries through cleanly, but the text itself may differ from Harvard's original in ways worth spot-checking before treating it as citation-accurate.
- **Because Free Law Project states CAP is already fully merged into CourtListener's live collection**, pulling CAP separately via Hugging Face would likely be **redundant** for Texas coverage going forward — the open question is narrower: does it add anything for **pre-CourtListener-scraping-era historical Texas cases** that predate CourtListener's own ingestion window, and if so, is that historical depth in scope for v1 or deferred to v2. **Not yet decided — flagged in §6.**

---

## 3. Statute corpus (Texas + Colorado)

### 3.1 Sources
- **Texas**: Texas Legislative Council (TLC), `https://statutes.capitol.texas.gov/` — download page `Download.aspx` (code-by-code zip), individual sections via `GetStatute.aspx?DocumentType=...` (HTML/Word) or static HTML pages (`.../Docs/GV/htm/GV.403.htm` pattern).
- **Colorado**: Office of Legislative Legal Services (OLLS), `leg.colorado.gov` / `content.leg.colorado.gov` — a search-cached page states OLLS provides the full statutory database as **SGML text files in a zip**, free on request; per-title-per-year download pages also exist under `content.leg.colorado.gov`.
- Both states, unlike case law, have the government providing a direct bulk-download channel — no reliance on a third-party non-profit mirror (like CourtListener for case law) is expected to be needed.

### 3.2 Unconfirmed download mechanics — concrete pre-engineering gap
- **Texas `Download.aspx` is a JS-rendered Angular SPA.** Both `curl` and the automated WebFetch tool used in A3 could only retrieve the Angular bootstrap shell, not the actual list of download links/formats. The zip/Word download description in §3.1 is a **search-snippet-based inference, not directly confirmed** — must be verified before it can be relied on for engineering.
- **Colorado's `content.leg.colorado.gov/agencies/office-legislative-legal-services/colorado-revised-statutes-data` page returned HTTP 403** on every automated fetch attempt (bot-blocking suspected). The SGML/zip distribution claim is sourced from a search-engine cache snippet, not a directly fetched primary page.
- **This is a concrete pre-engineering action item**, not a background caveat: before pipeline design can be finalized, someone must resolve, for both states, whether the described bulk-download path actually exists and what it returns. Options, in likely order of effort:
  1. **Manual download** — a person opens the page in a real browser (bypasses both the JS-rendering and bot-blocking problems) and documents the actual download options/format.
  2. **Contact the state agency directly** — TLC (Texas) and OLLS (Colorado) both have inquiry channels; this also resolves the licensing confirmation needed anyway (§3.3).
  3. **Approval to add browser-automation tooling** (e.g., Playwright) to this research/engineering environment — the current environment has only WebSearch/WebFetch, which cannot render JS or reliably get past bot-blocking; this was logged as a repeated blocker across A1 (case.law) and A3 (Texas/Colorado statute pages) and is likely to recur.

### 3.3 Copyright caveats
- **Texas**: bare statutory text is public domain (Banks v. Manchester 1888; Georgia v. Public.Resource.Org 2020 "edicts of government" doctrine — unannotated official text has no copyright; only annotations by a third party can be separately copyrighted). Thomson Reuters/West does not claim copyright over the bare text or the official numbering/compilation. **The product must use only the bare statutory text from statutes.capitol.texas.gov — not `Vernon's Texas Statutes and Codes Annotated`**, which is a Thomson Reuters product carrying copyright on its added annotations, case-note references, and legislative-history commentary. No explicit "no commercial redistribution" clause was found on TLC's policy page, but no explicit permission was found either — write-in confirmation recommended (§6).
- **Colorado**: bare text is public domain, and unlike Georgia, Colorado's General Assembly stopped even registering copyright on its annotated compilation as of 2016-03-04 (per Colorado LegiSource, 2017-04-06) — annotations here are written by state-paid legislative staff, not a contracted commercial publisher (contrast with Georgia's LexisNexis-drafted annotations, which were the subject of the 2020 Supreme Court case). This makes Colorado's statute-copyright posture more favorable than Texas's, though whether the 2016 practice change is a permanent policy or just a discontinued registration habit is legally ambiguous and unconfirmed by a primary document.
- **Third-party mirrors (Justia, Cornell LII) must not be used as a substitute source**, even though the underlying text is public domain: both explicitly forbid commercial redistribution of content accessed through their own sites in their terms of service (Justia: "reproduce, duplicate, copy, sell, trade, resell or exploit for any commercial purposes"; Cornell LII: "Distribution of these pages on the Internet does not constitute consent to any use of this material for commercial redistribution"). **Statute text must be sourced directly from the state government sites**, not from these convenience mirrors.

---

## 4. Update/refresh pipeline implications for the product

- The **underlying case-law source (CourtListener bulk data) refreshes quarterly** (last day of Mar/Jun/Sep/Dec) — this is a hard external ceiling; no daily/weekly bulk refresh is possible without switching to live API calls, which reopens the licensing question in §2.4.
- Statute sources (TLC, OLLS) refresh on their own legislative-session cadence, independent of case-law cadence, and typically only once or twice a year.
- **What the product should commit to**: the product's refresh promise to users should not exceed what the underlying source actually supports — i.e., **commit to a quarterly (or slower) corpus refresh cadence for case law**, matched to CourtListener's own regeneration schedule, rather than implying near-real-time coverage. Overpromising freshness (e.g., "always current") would be dishonest given a source that only regenerates 4x/year.
- This aligns with the **honesty-about-gaps framing** already established in the product design (`hero-workflow-wow-moments.md`): when a query falls outside the corpus, the product is designed to surface an explicit message naming the corpus's actual coverage and "last updated" date (e.g., "Texas public case-law corpus (coverage: reconciled against federal + Texas official reporters, last updated 2026-06-XX)... not found — this query may be outside the corpus"), tagged `coverage_gap=true` for audit-log purposes, rather than silently answering from stale or missing data. **The refresh-cadence commitment and the coverage-gap UX are the same design principle applied at two different layers** (batch pipeline cadence vs. per-query honesty) and should be designed together: the "last updated" date surfaced to users should be driven directly by the pipeline's actual last-successful-quarterly-ingest timestamp (see REQ-6 in §5), not a marketing-set value.
- Practical recommendation: state the refresh cadence to users in concrete terms tied to the actual bulk regeneration schedule (e.g., "case law corpus refreshed quarterly, following each source snapshot") rather than a vague "regularly updated" claim, and expose the corpus's actual last-ingested date in-product per the existing wow-moments design.

---

## 5. Data integrity / pipeline requirements

- **Integrity/diff pipeline against official sources is required, not optional, given this is a safety-critical legal-research context.** A3 explicitly flags this need for statutes: a local mirror parsing error (wrong section number, dropped clause, misattributed structure) is functionally the same failure mode as an AI hallucinated citation — both put a lawyer in front of a court relying on text that doesn't match the official record. The pipeline should periodically re-fetch a sample (or full corpus, if feasible) from the official source and diff against the locally indexed copy to catch mirror drift, parsing regressions, or upstream structural changes (e.g., renumbered sections after a legislative session).
- **This same integrity concern applies to case law**, not just statutes: CourtListener bulk exports are full-database snapshots regenerated independently each quarter — a corrupted or partial regeneration, or an unnoticed change to the Opinions CSV schema, should be caught by a validation step (row-count sanity checks per Texas court code, spot-diff of previously-ingested opinion text against the new snapshot) before the new index goes live.
- **If Harvard CAP (Hugging Face mirror) is used for historical backfill (§2.5 open item), it must be flagged distinctly in the integrity pipeline**: it is a third-party OCR re-derivation (Teraflop AI), not Harvard's original export, and is not guaranteed byte-identical to either Harvard's original digitization or to CourtListener's own copy of the same historical cases. Any case sourced from this mirror should carry a distinct provenance tag so a future integrity check (or a lawyer question about a specific citation) can trace it back to "third-party re-OCR'd copy" rather than "official government-adjacent record," and so it can be prioritized for spot-verification against another source if a discrepancy is ever suspected.
- Every ingested document (case law or statute) should carry, at minimum: source, license basis, retrieval timestamp, source's own update cadence, and (for case law) an "unannotated vs. annotated" flag to guard against an annotated (copyrighted) source ever being accidentally mixed in.

---

## 6. Remaining unresolved items before architecture can finalize the data layer

1. **Decide single-state vs. mixed-scope v1** (§1): Texas-only (case law + statutes), or Texas case law + Texas-and-Colorado statutes with clear per-corpus-type coverage messaging. Product/architecture decision, not yet made.
2. **Confirm TX and CO statute bulk-download mechanics** — via manual browser access, direct contact with TLC/OLLS, or approval to add browser-automation tooling (e.g., Playwright) to this environment. Currently unconfirmed due to JS rendering (Texas) and bot-blocking (Colorado). (§3.2)
3. **Decide whether Harvard CAP historical backfill is in v1 scope or deferred** — CourtListener already claims full CAP integration, so the only remaining value is pre-CourtListener-era historical Texas cases; needs a scoping decision plus, if in-scope, an integrity-tagging plan for the third-party OCR re-derivation caveat. (§2.5)
4. **Confirm CourtListener Opinions CSV column schema** (full-text field name, citation format) via `models.py` or an API `OPTIONS` request — required before ingestion engineering can start regardless of the above decisions. (§2.2)
5. **Obtain written confirmation from Free Law Project** that a bulk-CSV-download + local-index-only architecture (no runtime API calls) falls outside the "Membership-based API" commercial-use restriction — currently a reasoned inference from comparing the scope of two separately published pages, not an affirmative statement. (§2.4)
6. **Obtain written confirmation from TLC (Texas)** and, if Colorado statutes are in v1 scope, **from OLLS (Colorado)** that full bulk mirroring for a commercial on-prem product is permitted — neither state's policy pages contain an explicit prohibition, but neither contains an explicit permission either. (§3.3)
7. **Verify Colorado's 2016 annotation-copyright practice change** (registration discontinued) is a durable policy position and not merely a lapsed administrative habit that could resume — relevant only if Colorado statutes proceed to v1.
8. **Decide the product's stated refresh-cadence commitment to users** and wire it to the pipeline's actual last-successful-ingest timestamp, consistent with the existing coverage-gap/honesty UX design. (§4)

---

*This document performs no new research; it synthesizes A1, A2, and A3 (all completed 2026-07-06). Items marked as open/unconfirmed above are carried forward verbatim from those source documents and require follow-up (browser-automation verification, direct agency/vendor contact, or legal counsel review) before the architecture stage finalizes data-layer design decisions that depend on them.*

**Author**: AI research agent (synthesis/editorial pass)
**Last updated**: 2026-07-06
