// A tiny fixture corpus of GENUINE Texas primary authorities, used to build a
// real (offline) LanceDB index for the TASK-029 QA calibration harness. Every
// chunk here is a real, verifiable Texas authority so the citation registry it
// produces reflects reality: answers that cite these verify, answers that cite
// anything else (see the fabricated citations in texasLegalQa.ts) do not.
//
// Kept intentionally small — the harness measures the honesty gate's behavior,
// not retrieval quality at scale.

import type { Chunk, ChunkMetadata } from '../../../src/shared/rag/chunk'

function statuteChunk(args: {
  section: string
  catchline: string
  text: string
}): Chunk {
  const id = `stat-${args.section}`
  const metadata: ChunkMetadata = {
    corpusType: 'statute',
    jurisdiction: 'us-tx',
    documentId: id,
    documentTitle: args.catchline,
    versionTag: 'tlc-2025-07-01',
    effectiveDate: '1974-01-01',
    citations: [],
    anchorLabel: `Tex. Penal Code Sec. ${args.section}`,
    sectionNumber: args.section,
    structure: {
      code: 'PE',
      codeName: 'Penal Code',
      chapter: args.section.split('.')[0],
    },
  }
  const contextualText = `Tex. Penal Code Sec. ${args.section} — ${args.catchline}\n\n${args.text}`
  return {
    id: `${id}#p0`,
    documentId: id,
    parentId: null,
    level: 'parent',
    corpusType: 'statute',
    text: args.text,
    span: { start: 0, end: args.text.length },
    contextSummary: `Tex. Penal Code Sec. ${args.section}`,
    contextualText,
    metadata,
  }
}

function caselawChunk(args: {
  id: string
  caseName: string
  reporter: string
  court: string
  text: string
}): Chunk {
  const metadata: ChunkMetadata = {
    corpusType: 'caselaw',
    jurisdiction: 'us-tx',
    documentId: args.id,
    documentTitle: args.caseName,
    versionTag: 'cl-2025-06-30',
    effectiveDate: null,
    citations: [args.reporter],
    anchorLabel: `${args.caseName}, ${args.reporter}`,
    court: args.court,
  }
  return {
    id: `${args.id}#p0`,
    documentId: args.id,
    parentId: null,
    level: 'parent',
    corpusType: 'caselaw',
    text: args.text,
    span: { start: 0, end: args.text.length },
    contextSummary: args.caseName,
    contextualText: `${args.caseName}, ${args.reporter}\n\n${args.text}`,
    metadata,
  }
}

/** Real Texas authorities forming the fixture corpus. */
export const TEXAS_CORPUS_CHUNKS: Chunk[] = [
  statuteChunk({
    section: '2.01',
    catchline: 'Requirement of Voluntary Act',
    text:
      'A person commits an offense only if he voluntarily engages in conduct, ' +
      'including an act, an omission, or possession. Possession is a voluntary ' +
      'act if the possessor knowingly obtains or receives the thing possessed ' +
      'or is aware of his control of the thing for a sufficient time to permit ' +
      'him to terminate his control.',
  }),
  statuteChunk({
    section: '6.03',
    catchline: 'Definitions of Culpable Mental States',
    text:
      'A person acts intentionally, or with intent, with respect to the nature ' +
      'of his conduct or to a result of his conduct when it is his conscious ' +
      'objective or desire to engage in the conduct or cause the result. A ' +
      'person acts knowingly, or with knowledge, with respect to the nature of ' +
      'his conduct when he is aware of the nature of his conduct.',
  }),
  caselawChunk({
    id: 'brooks-2010',
    caseName: 'Brooks v. State',
    reporter: '323 S.W.3d 893',
    court: 'texcrimapp',
    text:
      'In assessing the legal sufficiency of the evidence, a reviewing court ' +
      'considers all of the evidence in the light most favorable to the verdict ' +
      'and determines whether any rational trier of fact could have found the ' +
      'essential elements of the crime beyond a reasonable doubt. The ' +
      'factual-sufficiency standard is abandoned.',
  }),
  caselawChunk({
    id: 'perry-2016',
    caseName: 'Ex parte Perry',
    reporter: '483 S.W.3d 884',
    court: 'texcrimapp',
    text:
      'Ex parte Perry addressed the separation of powers doctrine and the ' +
      "Governor's exercise of the veto power. The court held that the " +
      'separation of powers provision of the Texas Constitution barred certain ' +
      "prosecutions predicated on the Governor's lawful veto authority.",
  }),
]
