// Pure prompt assembly for the research orchestrator (TASK-016). Turns the user
// question plus the retrieved, parent-expanded hits into a single grounded prompt
// for the LLM. The instruction enforces the DR-007 honesty contract and
// PRD-RSCH-REQ-002: answer ONLY from the provided Texas-law context, cite every
// factual claim with one of the numbered sources, and say so when the context
// does not contain the answer.
//
// Pure (no LLM, no IO) so it is unit-testable in isolation.

import { MAX_PROMPT_LENGTH } from '../../../shared/llm/types'
import type { ExpandedHit } from '../../../shared/rag/search'

/** The grounding instruction prepended to every research prompt. */
export const RESEARCH_SYSTEM_INSTRUCTION = [
  'You are a Texas legal research assistant.',
  'Answer the question using ONLY the numbered Texas-law sources provided below.',
  'Do NOT use any outside knowledge. If the sources do not contain the answer, say that the corpus does not cover it.',
  'Every factual or legal claim MUST be followed by a citation drawn from the provided sources',
  '(the case name, reporter citation, or statute section shown in each source).',
  'Do not invent citations.',
].join(' ')

/** Reserve headroom below the hard cap for the instruction + question framing. */
const CONTEXT_BUDGET = Math.floor(MAX_PROMPT_LENGTH * 0.85)

/**
 * Assemble the grounded research prompt. Each hit contributes its stable anchor
 * label and its answer-context text — the expanded parent section when present
 * (the answer-context unit), else the matched child text. The concatenated
 * context is bounded so the final prompt never exceeds {@link MAX_PROMPT_LENGTH}.
 */
export function buildResearchPrompt(query: string, hits: ExpandedHit[]): string {
  const blocks = hits.map((h, i) => {
    const text = h.parent?.text ?? h.text
    return `[${i + 1}] ${h.metadata.anchorLabel}\n${text}`
  })

  const context = truncate(blocks.join('\n\n'), CONTEXT_BUDGET)

  const prompt = [
    RESEARCH_SYSTEM_INSTRUCTION,
    '',
    'Sources:',
    context.length > 0 ? context : '(no sources retrieved)',
    '',
    `Question: ${query}`,
    '',
    'Answer:',
  ].join('\n')

  // Final hard bound: even after the context budget, the instruction + question
  // could in principle push past the cap, so clamp defensively.
  return truncate(prompt, MAX_PROMPT_LENGTH)
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max)
}
