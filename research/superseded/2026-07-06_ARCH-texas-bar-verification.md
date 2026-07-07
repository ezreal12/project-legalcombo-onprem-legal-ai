> **⚠️ SUPERSEDED (2026-07-06) — do not use as an architecture input.** This research's own findings (no official bar-status API; scraping texasbar.com is ToS-prohibited) triggered a re-examination of the underlying premise, concluding Texas's UPL exemption is "software + disclaimer" based, not licensure-gate based (LegalZoom/Rocket Lawyer operate under the same exemption while serving non-attorneys). Commit `fca8161` replaced the PRD-GATE feature this research was meant to support with PRD-DISC (disclaimer-only, no identity/license verification of any kind) in `specs/product_specs.md` §3.1. Kept here only as historical record of why the pivot happened — the recommendations below (self-attestation, Certificate of Good Standing upload, license-verification vendors, etc.) do not apply to the current product design.

# Research: Programmatic Verification of Texas Attorney Bar Status (Install-Time + Periodic Gate)

- **Date:** 2026-07-06
- **Topic tag:** ARCH-texas-bar-verification
- **Researcher:** groundwork researcher agent
- **Overall confidence:** Medium-High (the negative findings — "no official API," "scraping is ToS-prohibited" — are verified from primary sources; the paid-vendor fit is corroborated-but-unverified and needs a sales/docs conversation)
- **Context:** One-person-built, fully offline desktop AI legal-research tool restricted to Texas-licensed attorneys (UPL / regulatory-risk mitigation). PRD requires verification at **first install** and **periodically thereafter (≈annually)**, NOT per query. No end-user CLI; the app (or the solo dev) performs the check, not the attorney pasting results into a form. Solo maintainer long-term: a modest ongoing paid API contract is acceptable; **heavy custom-scraper maintenance is an explicitly-flagged operational risk.**

---

## 0. Executive Summary

**There is no official State Bar of Texas API, developer program, or real-time data feed for attorney license-status lookup.** The only first-party mechanism is the public, human-facing "Find A Lawyer" web directory (an old Adobe ColdFusion `.cfm` app), whose profiles expose exactly the status this product needs — **active / inactive**, plus any **public disciplinary sanctions** — searchable by name *or* bar-card number. This is mandated as a public service by **Tex. Gov't Code § 81.115**, but the statute requires only "online availability to the public," not an API or bulk feed.

**Scraping that directory is explicitly prohibited by the site's Terms of Use** ("You may not utilize this site in any way that is counter to its intended purpose, including... mining, scraping or capture of data... through repetitive or automated means"; no commercial use; "criminal or civil liability"). So the one technically-easy path (the site is server-rendered HTML, no browser automation strictly required) is contractually off-limits and is precisely the "heavy custom-scraper maintenance / operational risk" the PRD warns against. **Do not build an automated scraper of texasbar.com.**

**No clean, modestly-priced third-party API resells verified 50-state bar status.** The "AI monitor" services that advertise "scans 50 state bar databases every 24 hours" (laws.city, hopb.co) are **consumer directory/matching sites that scrape the bars themselves** — no developer API. The real vendor category that *does* fit is **professional-license-verification / background-screening providers** (Verified Credentials, Checkr, TRUE/trueoriginal, Authenticate, iProspectCheck), which explicitly include *attorneys* and expose APIs — but they are built for employment screening (per-check pricing, sometimes human-in-the-loop, FCRA framing) and none is *confirmed* to offer instant Texas-bar good-standing at a documented modest price. This needs direct due diligence.

**The frequency (install + annual, not per-query) is the decisive fact.** A once-per-user-per-year check does not justify any real-time integration. The recommended design mirrors how the **federal immigration courts (EOIR)** actually gate attorney-only access: **self-attestation (bar number + name) + a verifiable evidence artifact + periodic re-attestation + disciplinary cross-check** — with optional **human spot-check against the free public directory** (a person doing a manual lookup is the directory's intended use and does not violate the anti-automation clause). Add a **paid license-verification vendor** later only if user volume outgrows manual spot-checking.

---

## 1. Official State Bar of Texas API / feed / bulk data (Research Q1)

| Question | Finding | Verification |
|---|---|---|
| Official attorney-status API / developer docs? | **None found.** No developer portal, no API docs, no data-sharing program surfaced across multiple targeted searches. The directory is the only first-party interface. | verified (absence; searched texasbar.com + web) |
| What the law requires | **Tex. Gov't Code § 81.115** requires the Bar to build a per-attorney profile "compiled in a format that permits the state bar to make the information... available online to the public." Mandated fields include law school + grad date, date licensed in TX, specialty certifications, primary practice location, **and any public disciplinary sanctions (TX and other states), with links to judgments.** No API/bulk-feed obligation. | verified (public.law statute text; FindLaw) |
| Status granularity available | Public profile shows **Active vs. Inactive** ("Inactive attorneys are not eligible to assist anyone with their legal needs in Texas") plus **public disciplinary history**. Lookups accepted **by name or by license (bar-card) number** — bar-number lookup enables exact-match verification. | corroborated (lawyerlegion; leaders-in-law; SBOT directory copy) |
| Legit bulk-data channel (NOT scraping) | **Yes, a separate lawful channel exists:** SBOT's own Privacy Policy states certain member information is subject to the **Texas Public Information Act** and "may be obtained by commercial vendors." Route = **Open Records / Public Information request** (Austin office; Open Records Center). This is distinct from scraping the web tool. | corroborated (SBOT privacy policy; publicinformation page) — **specifics unverified** (see §7) |
| Authoritative, non-programmatic verification | **Certificate of Good Standing:** ordered **online only** (no cash/check), **$25 + $1 handling** ($25 extra for overnight), delivered email/mail, **≤5 business days.** Authoritative but slow/manual — unsuitable for real-time in-app gating, but ideal as a user-supplied evidence artifact for an annual check. | verified (SBOT Common Lawyer Requests; Ltr Good Standing PDF) |
| Who holds the authoritative roll | Practical status source = **State Bar of Texas** membership directory. Ultimate licensing authority = **Supreme Court of Texas / Board of Law Examiners** (issues the license; SBOT administers membership + the public profile). | corroborated |

**Takeaway:** The public directory already contains the exact signal the product needs (active/inactive + discipline), keyed by bar number — but only as a human-facing web page. The lawful *data* route (not scraping) is a Public Information Act request, which likely yields a periodic snapshot rather than a real-time API.

---

## 2. Technical nature of the public lookup + scraping ToS (Research Q2)

**Technical structure.** The "Find A Lawyer" tool is an **Adobe ColdFusion application** (all URLs are `Template.cfm?...` / `Search_Form_Client_Main.cfm`). The visible search form is **lightweight, server-rendered HTML** — simple text inputs (First Name, Last Name, Law Firm; Advanced Search adds location/practice-area; bar-number search is supported). No evidence of a JS-heavy SPA or a public JSON/AJAX endpoint; results and profile pages appear to be plain server-rendered HTML. **Implication:** a naive `fetch` + HTML-parse would *technically* work without browser automation — which is exactly why the ToS restriction, not the tech, is the binding constraint.

**Terms of Use — scraping is expressly prohibited (verbatim):**
> "You may not utilize this site in any way that is counter to its intended purpose, including, but not limited to **mining, scraping or capture of data contained herein through repetitive or automated means.**"
>
> "You agree not to **sell, resell, reproduce, duplicate, copy or use for any commercial purposes** any portion of this site, or use of or access to this site."
>
> Violators "**may incur criminal or civil liability.**"

The member-directory pages additionally carry an "authorized for public use only; unauthorized use subject to civil and criminal penalties" notice.

| Path | Feasibility | Verdict |
|---|---|---|
| Automated scraping of texasbar.com | Technically easy (server-rendered HTML) | **Prohibited by ToS; do not do it.** Commercial product + automated capture = squarely within the banned conduct. Also fragile: legacy ColdFusion markup can change without notice, and repetitive automated hits invite IP/bot blocking. This is the "heavy scraper maintenance / operational risk" the PRD flags — avoid. |
| **Human manual lookup** against the same directory | Trivial at low volume | **Compliant.** One person manually verifying one attorney is the directory's *intended* public use; it is not "repetitive or automated." Viable zero-cost spot-check while user count is small. Does not scale, but scaling is a later problem. |

---

## 3. How existing legal-tech / adjacent products verify bar status (Research Q3)

**Key insight: even the commercial incumbents scrape — there is no clean official pipe anyone taps.**

- **"AI monitor" verification directories (laws.city, hopb.co):** market "our bots crawl official government legal registries across all US states... scans 50 State Bar databases every 24 hours." These are **B2C directory/badge platforms**, not developer APIs — and their status data is itself scraped, which carries the same reliability/liability caveats. Not usable as an integration. *(corroborated)*
- **Directories (Martindale, Avvo, FindLaw, Justia, Lawyers.com):** aggregate bar-admission data from bars + self-reported + ratings, but "**do not have the legal authority to confirm a license**"; state-bar directories are consistently described as more accurate. Not authoritative. *(corroborated)*
- **Legal-data APIs (LexisNexis/Lex Machina, Fastcase Legal Data API, UniCourt law-firm API):** sell litigation analytics / law-firm / normalized attorney data — **not a "is this attorney in good standing right now" endpoint.** Wrong product shape. *(corroborated)*
- **Practice-management tools (Clio, MyCase):** no evidence of built-in automated bar-status verification during onboarding; bar number is captured as profile data. Attorney-status assurance is effectively **self-declared**. *(unverified — vendor docs silent; would need direct confirmation)*
- **Federal precedent — EOIR (immigration courts):** the U.S. DOJ gates attorney-only appearances **without** any automated 50-state API. Mechanism = attorney **self-registration + good-standing requirement**, "**ask to see the attorney's bar card or certificate of good standing,**" "most locations maintain online databases... a few require a call," **plus a centralized "List of Currently Disciplined Practitioners"** cross-check. This is a working, government-grade model for exactly this gate. *(verified via EOIR pages, recovered by search — see §6 access note)*
- **The real fitting vendor category — professional-license-verification / background screeners:** **Verified Credentials** (API since... est. 1984, dedicated professional-license-verification product), **Checkr** ("directly integrated with license databases for... real-time results"), **TRUE / trueoriginal** ("instant professional license verification... including legal services"), **Authenticate** (API or portal), **iProspectcheck**. All explicitly list **attorneys** among covered professions and expose APIs. **This is the primary paid-integration candidate.** *(corroborated existence)*

**Honest caveat on the vendor category (unverified):** none of these is confirmed to offer *instant, real-time* Texas-bar good-standing at a *documented, modest* price. They are built for **employment/tenant background screening** — expect (a) per-check pricing (fine here: annual cadence keeps volume ≈ one check/user/year), (b) possible human-in-the-loop / turnaround for some states, (c) **FCRA / permissible-purpose framing** that may or may not fit "gating my own software's users," and (d) their Texas data may itself be scraped/manually pulled. **Requires a direct sales + terms + Texas-coverage + latency + price conversation before committing.**

---

## 4. Realistic fallback / recommended design (Research Q4)

Because the check is **install + annual, not per-query**, optimize for **low maintenance and defensibility**, not real-time automation. Recommended, in priority order:

**PRIMARY — Self-attestation + verifiable evidence + periodic re-attestation (the EOIR model).** Lowest maintenance, no third-party dependency, defensible.
- At install: user enters **name + bar-card number**, **attests** to active TX status, and **uploads evidence** — either (a) a current **Certificate of Good Standing** PDF ($25, authoritative, verifiable elements) or (b) a **PDF/screenshot of their own texasbar.com public profile** showing Active status.
- **Human spot-check** (optional, ToS-compliant): solo dev manually confirms the bar number against the free public directory. Trivial at low volume; the *only* labor that doesn't scale — but a good problem to have.
- **Annually:** re-attestation + fresh evidence artifact; app locks premium/UPL-sensitive features until renewed.
- **Ongoing hardening:** cross-reference the Bar's **published disciplinary actions** (Texas Bar Journal / disciplinary notices) — the EOIR "disciplined practitioners list" analog — to catch mid-cycle suspensions/disbarments.
- Store the attestation + artifact + timestamp in the local audit log (ties into the encryption/audit design already researched) as your compliance paper trail.

**SECONDARY — Paid professional-license-verification API** (Verified Credentials / TRUE / Checkr / Authenticate). Adopt if/when manual spot-check stops scaling. Annual cadence means even $5–20/check ≈ one charge per user per year — "modest ongoing cost" territory. **Gate:** confirm TX bar coverage, real-time vs. batch latency, per-check price, and that their terms permit "verifying my product's users."

**TERTIARY — Texas Public Information Act data request** → build a **local lookup table**, refreshed periodically (e.g., quarterly/annually). Avoids per-check vendor fees and stays fully offline between refreshes (fits the offline-first product). **Gate:** confirm with SBOT Open Records that a member file is obtainable, its cost, refresh cadence, delivery format, and — critically — whether it includes **real-time active/inactive + disciplinary status** at sufficient granularity. Adds a manual refresh chore but no scraper.

**DO NOT — Automated scraping of texasbar.com.** ToS-prohibited (mining/scraping/automated capture + no commercial use; civil/criminal-liability language), fragile legacy-ColdFusion HTML, bot-blocking risk = the exact heavy-maintenance operational risk to avoid.

**Suggested concrete v1:** PRIMARY (attestation + Certificate-of-Good-Standing upload + annual re-attestation + human spot-check + disciplinary-list cross-check). Keep the verification step behind a clean internal interface so a SECONDARY vendor API or TERTIARY PIA table can slot in later without touching the rest of the app.

---

## 5. Pitfalls / risks

| Severity | Pitfall | Consequence | Correct approach |
|---|---|---|---|
| Critical | Building an automated scraper of texasbar.com | Breaches ToS (civil/criminal-liability language); breaks on ColdFusion markup changes; IP-blocked; ongoing solo maintenance burden | Never scrape. Human spot-check, PIA data, or paid vendor. |
| Major | Assuming a turnkey "50-state bar API" exists at modest price | Wasted procurement time; the incumbents actually scrape | Treat license-verification vendors as the realistic (but employment-screening-shaped) option; do direct due diligence. |
| Major | Treating "active" as "eligible to practice" without checking discipline | Miss a suspended/disciplined-but-still-"active-record" attorney → UPL-adjacent risk the product exists to mitigate | Verify **active AND** cross-check public disciplinary sanctions (§ 81.115 profiles include these). |
| Major | FCRA / permissible-purpose blind spot with screening vendors | Some providers frame checks under FCRA (employment/tenant); using for product-gating may not fit their terms | Clarify permissible purpose + terms in writing before signing. |
| Minor | Relying on a one-time PIA snapshot as if real-time | Status drifts between refreshes (someone suspended mid-year) | Pair snapshot table with disciplinary-notice monitoring + annual re-attestation. |
| Minor | Active/Inactive vs. "administratively suspended" granularity | Nonpayment/non-MCLE suspensions may present differently than the binary active/inactive | Confirm how suspensions surface in the profile / any data file (§7 gap). |

---

## 6. Access failures encountered (flagged per instruction)

| Date | Resource | Failure | Recovery |
|---|---|---|---|
| 2026-07-06 | `texasbar.com` "Find A Lawyer" search form (`Template.cfm?...Search_Form_Client_Main.cfm`) | **WebFetch timeout > 60s** (slow legacy ColdFusion page or bot mitigation) | Recovered structure from the printer-friendly `PrinterTemplate.cfm?section=simple_search` variant + search snippets. |
| 2026-07-06 | `justice.gov/eoir/attorney-licensing-verification` | **HTTP 403 Forbidden** | Recovered content via WebSearch (EOIR verification process, disciplined-practitioners list). |
| 2026-07-06 | `txcourts.gov/supreme/attorney-certificates-licensing-name-changes` | **HTTP 403 Forbidden** | Recovered Certificate-of-Good-Standing cost/process via SBOT pages + search. |

No content was fabricated to fill these gaps; recovered facts are labeled by the source that actually confirmed them.

---

## 7. Research gaps (need direct confirmation before build)

1. **Texas Public Information Act member file:** existence, cost, delivery format, refresh cadence, and whether it includes real-time **active/inactive + disciplinary** status. *(corroborated that member info is PIA-subject and vendor-obtainable; specifics unverified — call SBOT Open Records Center.)*
2. **License-verification vendor fit:** exact **Texas bar** coverage, real-time vs. batch latency, **per-check price**, and terms permitting product-user gating — for Verified Credentials / TRUE / Checkr / Authenticate. *(existence corroborated; fit unverified — sales/docs conversation required.)*
3. **Suspension granularity:** how "administratively suspended" (nonpayment/non-MCLE) vs. disciplinary suspension surfaces in the public profile and in any data file. *(unverified.)*
4. **Hidden endpoints:** whether the live search exposes any JSON/AJAX call (couldn't fully load the live form due to timeout). Appears server-rendered HTML. *(unverified — moot given the scraping ToS prohibition.)*
5. **Clio/MyCase onboarding:** whether they do any real bar-number validation vs. pure self-declaration. *(unverified — likely self-declared.)*

---

## 8. Sources

| Type | URL | Accessed | Reliability |
|---|---|---|---|
| Official (statute) | https://texas.public.law/statutes/tex._gov't_code_section_81.115 | 2026-07-06 | high |
| Official (statute) | https://codes.findlaw.com/tx/government-code/gov-t-sect-81-115.html | 2026-07-06 | high |
| Official (ToS — scraping prohibition, verbatim) | https://www.texasbar.com/AM/template.cfm?section=terms_of_use | 2026-07-06 | high |
| Official (directory search form) | https://www.texasbar.com/AM/PrinterTemplate.cfm?section=simple_search | 2026-07-06 | high |
| Official (Find A Lawyer — timed out) | https://www.texasbar.com/AM/Template.cfm?Section=Find_A_Lawyer&Template=%2FCustomSource%2FMemberDirectory%2FSearch_Form_Client_Main.cfm&Find=1 | 2026-07-06 | high |
| Official (Certificate of Good Standing) | https://www.texasbar.com/AM/Template.cfm?Section=Common_Lawyer_Requests1&Template=%2FCM%2FHTMLDisplay.cfm&ContentID=28970 | 2026-07-06 | high |
| Official (PIA / privacy — bulk data channel) | https://www.texasbar.com/am/template.cfm?section=privacy_policy | 2026-07-06 | high |
| Official (Open Records) | https://www.texasbar.com/publicinformation/ | 2026-07-06 | high |
| Official (federal precedent, 403 — recovered via search) | https://www.justice.gov/eoir/attorney-licensing-verification | 2026-07-06 | high |
| Official (EOIR representation) | https://www.justice.gov/eoir/can-someone-represent-you-eoir | 2026-07-06 | high |
| Official (TX Supreme Court certificates, 403) | https://www.txcourts.gov/supreme/attorney-certificates-licensing-name-changes/ | 2026-07-06 | high |
| Reference (active/inactive status, TX licensing) | https://www.lawyerlegion.com/associations/state-bar/texas | 2026-07-06 | medium |
| Reference (ABA — 44 states+DC publish online DBs) | https://www.americanbar.org/groups/legal_services/flh-home/flh-lawyer-licensing/ | 2026-07-06 | high |
| Vendor (professional license verification) | https://verifiedcredentials.com/professional-license-verification | 2026-07-06 | medium |
| Vendor (professional license verification) | https://checkr.com/background-check/professional-license-verification | 2026-07-06 | medium |
| Vendor (professional license verification) | https://trueoriginal.com/resources/professional-license-verification | 2026-07-06 | medium |
| Vendor (professional license verification) | https://info.authenticate.com/professional-license-verification | 2026-07-06 | medium |
| Legal-data API (wrong shape, for elimination) | https://www.fastcase.com/solutions/legal-data-api/ | 2026-07-06 | medium |
| "AI monitor" consumer directory (scrapes; not an API) | https://laws.city/verify-license/ | 2026-07-06 | low |
| "AI monitor" consumer directory (scrapes; not an API) | https://www.hopb.co/attorney-license-lookup | 2026-07-06 | low |
