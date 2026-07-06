# A1 (follow-up): CourtListener & Harvard CAP — Concrete Download Mechanics, License Text, and Commercial-Use Boundary

**Research date**: 2026-07-06
**Scope**: This file answers *how exactly to download the corpus and on what legal terms*, as a deeper/English-language companion to `2026-07-06_A1-caselaw-download-mechanics.md` (same day, same topic, Korean). It does not re-litigate the license-feasibility conclusion already reached in `2026-07-05_P1-1_caselaw-db-license.md` — that conclusion (bulk data = usable, paid membership API = commercially restricted) is treated as the baseline and is verified/tightened here with exact clause text and a few new 2026 developments.
**Method**: WebSearch + WebFetch only (no browser automation available in this environment). Every claim below is tagged with its source URL and access date. Failed access attempts are logged explicitly in §5 rather than silently omitted, per project convention.

---

## 1. CourtListener bulk data — exact mechanics

### 1.1 URLs
- **Entry point**: `https://www.courtlistener.com/help/api/bulk-data/` → returns **HTTP 301** → `https://wiki.free.law/c/courtlistener/help/api/bulk-data/bulk-legal-data` (confirmed live via WebFetch, 2026-07-06; this is the same redirect target found in the earlier same-day research, so the URL structure has not moved).
- **Actual file storage (browsable S3 listing)**:
  `https://com-courtlistener-storage.s3-us-west-2.amazonaws.com/list.html?prefix=bulk-data/`
- **Separate embeddings dataset (~2TB, not the same thing as the case-text bulk data)**:
  `aws s3 sync s3://com-courtlistener-storage/embeddings/opinions/ . --no-sign-request` (public, unsigned S3 request — no account/credentials needed).

### 1.2 File format
- **CSV**, UTF-8, with header rows, generated directly via PostgreSQL's `COPY TO` command (i.e., these are literal relational-table dumps, not a bespoke export format). Confirmed verbatim from the wiki page (2026-07-06 fetch).
- No JSON/XML/SQL-dump bulk option is documented on this page — CSV is the only stated bulk format. (The REST API separately returns JSON, but that is API access, not bulk download — see §2.)

### 1.3 How it's split
Split **by database table**, not by jurisdiction/court/date. Confirmed categories:
- Courts, Dockets, Opinion Clusters, Opinions, Citations Map, Parentheticals, Judges, Oral Arguments, Financial Disclosures.
- Each file is a **full snapshot, not a delta**: "Files are snapshots, not deltas, meaning each file contains everything in our database at the time of generation" (verbatim, wiki page). Practical implication: there is no native per-state or per-date-range file — filtering by jurisdiction (e.g., Texas/Colorado only) has to happen after download, by filtering the Courts/Opinion-Clusters CSVs on the relevant court-ID columns.
- Exact column schema (e.g., which column holds full opinion text vs. HTML/XML markup) is **not documented on this page** — the wiki explicitly points engineers to the codebase (`models.py`) or to an HTTP `OPTIONS` request against the REST API to get field definitions. This remains an unverified item for actual ingestion engineering.

### 1.4 License marking (exact text)
> "Our bulk data files are free of known copyright restrictions."

Marked with the **Public Domain Mark** (https://creativecommons.org/publicdomain/mark/1.0/). Source: `https://wiki.free.law/c/courtlistener/help/api/bulk-data/bulk-legal-data`, fetched 2026-07-06. This license text is applied specifically to the **bulk data files themselves** — it is a separate statement from anything about the API (see §2).

### 1.5 Update/refresh cadence for bulk exports specifically
> "Bulk data files are regenerated quarterly on the last day of March, June, September, and December beginning at 3AM PST. Generation can take many hours, but in general is expected to conclude before the next day."

This is the exact cadence — **quarterly**, not continuous, and distinct from CourtListener's live scraping (Juriscraper), which updates the live site/API far more often. Practical implication for the product: if the on-prem product syncs from bulk exports, its "freshness" ceiling is one quarter, not real time. A same-day-refresh design would require hitting the (commercially-restricted) API instead, which reopens the licensing question in §2.

---

## 2. Bulk download vs. paid API — the precise commercial boundary

### 2.1 Exact restriction clauses (Membership API only)
From `https://free.law/membership/allowed-api-usage/` (fetched 2026-07-06):

> "Membership-based API access may not be used to power a revenue-positive commercial product, service, or feature."

> "Membership-based API access is for small firms only. If yours has more than five attorneys, let's discuss if a commercial agreement makes sense instead."

> "Membership-based API access may not be used to build tools for for-profit or non-profit organizations, even if those tools aren't sold outside the company." (i.e., internal tooling counts as commercial use.)

> "Commercial users should contact our partnerships team to set up an agreement that fits the use case."

### 2.2 Scope check: does this reach the bulk data files?
No restriction language of this kind exists on either the bulk-data wiki page or the allowed-API-usage page with respect to bulk downloads. The allowed-usage page is scoped, in its own text, to **"Membership-based API access"** — a defined term distinct from "Bulk Data," which FLP documents in a separate wiki subsection (`/wiki/c/courtlistener/help/api/bulk-data` vs. `/wiki/c/courtlistener/help/api/rest`). The bulk-data page carries only the Public Domain Mark, with no commercial-use carve-out or exclusion.

**This is consistent with, and does not change, the P1-1/A1 conclusion**: an architecture that (a) downloads the quarterly CSV snapshots, (b) builds a local search index from them, and (c) never calls the CourtListener REST API at runtime, is not textually covered by the "revenue-positive commercial product" restriction — because that restriction's own wording is scoped to "Membership-based API access," and the bulk files are licensed separately under the Public Domain Mark with no such clause attached.

**Caveat, unchanged from prior research**: no FLP-published document was found that states this distinction affirmatively and explicitly ("bulk data has no commercial-use restriction, unlike the API") — the conclusion above is drawn by comparing the scope of two separate pages' language, not from a single sentence that resolves the ambiguity outright. A written confirmation from Free Law Project before commercial launch is still the recommended risk-closing step (same recommendation as `P1-1` and the same-day `A1` file).

### 2.3 New in 2026: API access mechanics changed, restriction clause did not
`https://free.law/2026/05/07/api-included-in-memberships/` (fetched 2026-07-06):
> "Starting today, any CourtListener member can connect directly to all our APIs, no need to fill out a contact form and wait for access to be granted."
- Default per-user rate limit was **lowered** from the prior 5,000 requests/hour ("we gave every CourtListener user 5,000 API requests per hour out of the box") to a lower default, with grandfathering: "If you've ever made 1,000 or more API requests, you're grandfathered in" at the old limit.
- This same announcement previews an **MCP Connector for Claude** (confirmed live the following week per `free.law/2026/05/12/courtlistener-is-now-available-inside-claude/` — CourtListener is now queryable as a tool inside Claude/other AI assistants via MCP). This is a new access channel in 2026 not present in earlier research, but it is API-based and would be subject to the same membership commercial-use restriction — it does not create a new bulk-data pathway and does not change §2.2's analysis.
- **Net effect**: the commercial-use restriction clause itself is unchanged by this update. Only the ergonomics of getting API access (no more waiting on a contact form) changed.

### 2.4 New finding: an actual official commercial-data rate card exists
`https://free.law/data-consulting/` (fetched 2026-07-06) — "Data Services and Consulting" page, not previously surfaced in earlier research runs:
- Services offered: bulk PACER data gathering, custom research/reports, data processing help, API access, and "consulting guidance on startup ideas and legal technology projects."
- **Explicit hourly rate card** (verbatim structure from page):

| Client category | Rate |
|---|---|
| Researchers & academics | $140/hour |
| Journalists | $70–180/hour (means-tested) |
| Non-profits | $140–180/hour (means-tested) |
| **For-profit organizations** | **$170–750/hour** |

- "There is a one hour minimum and billing is rounded up to the nearest half hour."
- The page explicitly targets for-profit clients, citing past work with "publicly traded companies" and "the biggest accounting firms in the world," and lists OpenAI among past collaborators — i.e., FLP has already done paid commercial-data engagements with at least one large AI company.
- **Read on this**: this is a **project/consulting rate**, not a flat "commercial license fee" for the corpus. It's the channel to use if the free quarterly CSV snapshots turn out to be insufficient (e.g., need a custom Texas/Colorado-only extract, faster-than-quarterly refresh, or a formal written commercial-use agreement) — not a required gate for merely using the free bulk data as licensed. This modifies prior research, which had not located a concrete commercial rate card at all.

---

## 3. Harvard CAP (case.law) — current state confirmed

### 3.1 Official status (Harvard Library Innovation Lab, 2024-03-26 announcement)
`https://lil.law.harvard.edu/blog/2024/03/26/transitions-for-the-caselaw-access-project/` (re-fetched 2026-07-06, same conclusion as prior research):
> "We will continue hosting the CAP data in bulk for researchers, and as individual readable cases, at case.law."
> "...we will be winding down services that can be better provided elsewhere, such as the search function and API."
> The Free Law Project's CourtListener "already includes all CAP cases, as well as cases scraped from court websites."

So: CAP is archived-but-not-deleted — search/API discontinued, bulk hosting nominally continues, and CourtListener is the de facto successor for search/currency.

### 3.2 Does case.law's own download page still work? — No, confirmed 404 again today
`https://case.law/download/` → **HTTP 404 Not Found** (fetched 2026-07-06). This matches the same-day `A1-caselaw-download-mechanics.md` finding — the direct-from-Harvard bulk download page is gone, not merely reorganized. `case.law/` and `case.law/about/` are JS-rendered SPA pages that WebFetch could not extract body text from (only page titles returned) — logged as failed-access attempts in §5, not treated as evidence of content one way or the other.

### 3.3 Practical download channel today: Hugging Face mirror
`https://huggingface.co/datasets/free-law/Caselaw_Access_Project` (fetched 2026-07-06):
- **Format**: Parquet.
- **Size**: 38.1 GB total.
- **License**: exact quote — "The Caselaw Access Project dataset is licensed under the CC0 License."
- **Coverage**: 6.6–6.7M state and federal court decisions, ~360 years.
- **Important provenance caveat, newly surfaced**: the dataset card states this is "a processed and cleaned version created by Teraflop AI, which corrected OCR errors and improved text formatting from the original Harvard Law Library digitization project." This means the most accessible current bulk channel is a **third-party re-derivation**, not an unmodified copy of Harvard's original export — inherited CC0 licensing should carry through cleanly (CC0 is not conditional on redistributor identity), but the *text itself* may differ slightly from Harvard's original OCR in ways worth spot-checking before treating it as authoritative for citation-accuracy purposes.
- A Kaggle mirror (`kaggle.com/harvardlil`) was also identified in the prior same-day research but not independently re-verified in this pass.

---

## 4. What changes the picture vs. the baseline summary

1. **CourtListener's commercial-restriction clause has not changed** in 2026 — re-confirmed verbatim, identical wording to the prior research. No news here; treat this as re-verified, not new.
2. **API access mechanics loosened in May 2026** (no more contact-form gating; direct connection for all members) but with a **lower default rate limit** for new/low-volume users — a wash for anyone already planning to avoid the API at runtime.
3. **New MCP/Claude integration (May 2026)** is a new distribution channel worth knowing about for competitive-landscape purposes (third-party AI assistants can now query CourtListener directly), but it is API-based and doesn't change the bulk-data legal analysis.
4. **A concrete commercial rate card was found** (`free.law/data-consulting/`, $170–750/hr for for-profit orgs) — this is new information not present in earlier research passes. It is not a "cheaper official commercial licensing tier" for the free bulk data (the bulk data remains free under the Public Domain Mark regardless); rather, it's the price of *custom* data engineering/consulting work if the off-the-shelf quarterly CSVs are insufficient. Useful to know this exists and roughly what it costs, but it does not gate the base use case of downloading and locally indexing the public-domain bulk files.
5. **case.law's own download page is confirmed dead (404)** as of today, re-verified independently — Hugging Face (via Free Law Project's redistribution, processed by a third party, Teraflop AI) is the practical channel, not case.law itself. This is a firmer confirmation than before, and adds the new caveat that the HF copy is OCR-cleaned/reprocessed, not a byte-identical mirror of Harvard's original files.

---

## 5. Failed access attempts (logged per project convention)

| URL | Result | Date | Note |
|---|---|---|---|
| `https://www.courtlistener.com/faq/` | HTTP 403 Forbidden | 2026-07-06 | Could not verify FAQ page's exact "9M+ cases" wording directly; that figure remains sourced only from search-engine summaries, not a fetched primary page, in both this and the prior same-day research. |
| `https://case.law/` | Body not retrieved — WebFetch returned only page title ("Caselaw Access Project"), consistent with a JS-rendered SPA that doesn't serve content in initial HTML | 2026-07-06 | Same failure mode noted in the same-day `A1-caselaw-download-mechanics.md`; would need browser automation (e.g., Playwright) to resolve, which is unavailable in this environment. |
| `https://case.law/about/` | Body not retrieved — title only ("About \| Caselaw Access Project") | 2026-07-06 | Same as above. |
| `https://case.law/download/` | HTTP 404 Not Found | 2026-07-06 | Confirms (not new) that the direct Harvard bulk-download page is gone. |

---

## 6. Bottom line

- **Download mechanics for CourtListener bulk data are now nailed down concretely**: S3-hosted CSV snapshots (one per DB table), Public Domain Mark license (verbatim: "free of known copyright restrictions"), regenerated quarterly (last day of Mar/Jun/Sep/Dec, 3AM PST). No native per-jurisdiction split — filtering by state/court has to happen client-side after download.
- **The bulk-vs-API commercial distinction survives 2026 changes intact**: the "no revenue-positive commercial product" clause is textually scoped to "Membership-based API access" and does not appear anywhere in the bulk-data license language. This is the same conclusion as the same-day `A1-caselaw-download-mechanics.md` and `P1-1`, now backed by more precisely quoted clause boundaries — still an inference from comparing scoped page language, not an affirmative single-sentence carve-out, so a written confirmation from Free Law Project before commercial launch remains the recommended closing step.
- **Harvard CAP is confirmed archived-but-CC0**: case.law's own download page is dead (404, re-verified), and the practical channel is a Hugging Face mirror that is a third-party OCR-cleaned re-derivation of the original data — still CC0-licensed, but not byte-identical to Harvard's original files, which is a new caveat worth carrying into any citation-accuracy QA process.
- **New in 2026, not license-relevant but worth knowing**: Free Law Project loosened API access mechanics and opened a Claude/MCP integration channel, and has a documented for-profit consulting rate card ($170–750/hr) for custom data work beyond the free quarterly bulk exports.

---

*This research used WebSearch + WebFetch only (no browser automation available). Several case.law pages are JS-rendered SPAs that WebFetch cannot extract body text from; those gaps are logged in §5 rather than papered over. Legal conclusions here are directional risk assessment, not legal advice — a written confirmation from Free Law Project and/or outside counsel review is recommended before final commercial commitment, consistent with the standing action item from `P1-1` and the same-day `A1` file.*

**Author**: AI research agent
**Last updated**: 2026-07-06
