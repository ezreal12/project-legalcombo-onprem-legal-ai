/**
 * Single canonical source of the disclaimer copy. Imported by BOTH the first-run modal and
 * the persistent banner so the wording can never drift between them.
 *
 * Compliance model is disclaimer-only: the acknowledgement is a single "I understand" action.
 * There is intentionally NO identity/credential/bar-number/"I am an attorney" language here.
 */

export const DISCLAIMER_MODAL_TITLE = 'Not Legal Advice'

export const DISCLAIMER_MODAL_BODY =
  'LegalCombo provides legal research information for Texas law and is not a substitute for ' +
  'advice from a licensed attorney. It does not create an attorney-client relationship. ' +
  'Verify every result against the official source before relying on it.'

/** Label for the sole actionable control in the modal — an acknowledgement, never an attestation. */
export const ACKNOWLEDGE_LABEL = 'I understand'

/** Persistent banner shown on every answer screen (reused by M3). */
export const DISCLAIMER_BANNER_TEXT =
  'Not legal advice. LegalCombo is a research tool for Texas law and does not replace a licensed attorney.'
