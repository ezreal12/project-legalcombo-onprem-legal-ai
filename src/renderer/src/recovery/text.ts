/**
 * Single canonical source of the recovery-code UI copy, so the display and the
 * confirmation screens can never drift. The recovery code itself is never stored
 * in this module — it is supplied at runtime from the one-time issue IPC result.
 */

export const RECOVERY_DISPLAY_TITLE = 'Save Your Recovery Code'

export const RECOVERY_DISPLAY_BODY =
  'This one-time recovery code can unlock your encrypted data if this device’s ' +
  'credential store is ever lost. Print it or store it somewhere safe now — for ' +
  'your security it will never be shown again.'

/** Advances from the display screen to the confirmation step. */
export const RECOVERY_SAVED_LABEL = 'I have saved it'

export const RECOVERY_CONFIRM_TITLE = 'Confirm Your Recovery Code'

export const RECOVERY_CONFIRM_BODY =
  'Re-enter the recovery code exactly as shown to confirm you saved it correctly.'

/** Accessible label for the code input field. */
export const RECOVERY_INPUT_LABEL = 'Recovery code'

export const RECOVERY_CONFIRM_LABEL = 'Confirm'

/** Shown while the entered code is being verified. */
export const RECOVERY_VERIFYING_LABEL = 'Verifying…'
