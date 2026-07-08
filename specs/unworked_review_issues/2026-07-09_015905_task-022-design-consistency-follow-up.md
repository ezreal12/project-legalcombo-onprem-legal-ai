# Unworked Review Issues

**Run:** 2026-07-09 01:59:05
**Task:** TASK-022: 매터 범위 질의 통합 (design-consistency follow-up)
**Total:** 3 (0 critical, 0 major, 3 minor)

## Minor

1. [ ] **design-consistency-checker** | `src/renderer/src/components/MatterScopeSelector.module.css:1` | brand-color
   No `@media (prefers-color-scheme: dark)` override is defined for this banner, unlike its closest semantic sibling SearchScopeBanner.module.css (also a scope banner, same feature family) and several other components in this directory (CoverageGapNotice, CitationSourcePanel, AnswerView, ResearchWorkspace, ReportProblem, CorpusFreshnessWarning all define dark-mode overrides). In a dark-mode OS/app context this component will keep its light indigo gradient (#eef2ff→#e0e7ff) and white select background, likely clashing with surrounding dark-mode surfaces.
   *Recommendation:* Add a dark-mode block mirroring SearchScopeBanner.module.css's pattern, e.g. darker gradient background and adjusted border/text colors, so the banner doesn't stand out as unstyled in dark mode.

2. [ ] **design-consistency-checker** | `src/renderer/src/components/MatterScopeSelector.module.css:46` | accessibility
   The select's border (`#a5b4fc` on white background) measures ~1.99:1 contrast, short of WCAG 1.4.11's 3:1 non-text-contrast guideline for UI component boundaries. This is not a regression introduced by this task, however — it matches the pre-existing sibling pattern in MatterWorkspace.module.css (`#cbd5e1` border on white/`#f8fafc`, ~1.4-1.5:1), so it is a systemic, codebase-wide pattern rather than something unique to this component.
   *Recommendation:* Low priority given it matches existing convention; if addressed, do so codebase-wide (e.g. darken select/input borders to something like #6366f1 or add a subtle box-shadow) rather than only in this one component, to keep the selector family visually consistent.

3. [ ] **design-consistency-checker** | `src/renderer/src/components/MatterScopeSelector.tsx:40` | accessibility-labels
   The <select> is wrapped in a <label> with visible text "질의 범위 (매터 선택)", but the select also carries `aria-label="질의 범위 매터 선택"`. Per accessible-name computation, an explicit aria-label always wins over an implicit wrapping-label association, so screen-reader/voice-control users hear "질의 범위 매터 선택" while sighted users see "질의 범위 (매터 선택)" — two sources of truth that can drift out of sync, and a partial WCAG 2.5.3 Label-in-Name mismatch (the accessible name doesn't contain the visible label's parenthetical). This also deviates from the sibling matter-select pattern in the same file (MatterWorkspace.tsx line 59-66), which relies solely on the wrapping <label> text with no redundant aria-label and achieves the same 'keyboard + accessible name' goal without duplication.
   *Recommendation:* Drop the standalone `aria-label` and let the wrapping <label> text ("질의 범위 (매터 선택)") be the sole accessible name, matching the MatterWorkspace select convention — the wrapping <label> alone already satisfies the task's 'aria-label 또는 텍스트' requirement. If the more explicit wording is preferred for screen readers, make the visible label and aria-label identical strings instead of near-duplicates.
