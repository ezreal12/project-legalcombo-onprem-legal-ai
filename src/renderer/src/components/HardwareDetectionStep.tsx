import { useEffect, type JSX } from 'react'
import { useHardwareDetection } from '../hooks/useHardwareDetection'
import { toHardwareSummaryView } from '../../../shared/llm/installHardware'
import {
  HARDWARE_STEP_TITLE,
  HARDWARE_STEP_DESCRIPTION,
  HARDWARE_DETECTING_LABEL,
  AVAILABLE_RAM_FIELD_LABEL,
  TOTAL_RAM_FIELD_LABEL,
  AVX2_FIELD_LABEL,
  MODEL_TIER_FIELD_LABEL,
} from '../install/text'
import styles from './HardwareDetectionStep.module.css'

/**
 * Standalone install-step panel that auto-detects hardware on mount and summarizes it
 * (available RAM, AVX2 support, selected model tier). Self-contained — it owns its own
 * detection hook and copy — so TASK-027 can relocate it into the DR-008 wizard sequence as
 * a move, not a rewrite. Stable data-testids drive the e2e assertions.
 */
export interface HardwareDetectionStepProps {
  /** Fired once the report has loaded, so the wizard can enable advancing past this step. */
  readonly onReady?: () => void
}

export function HardwareDetectionStep({ onReady }: HardwareDetectionStepProps = {}): JSX.Element {
  const { status, report } = useHardwareDetection()

  useEffect(() => {
    if (report) onReady?.()
  }, [report, onReady])

  return (
    <section
      className={styles.step}
      aria-labelledby="hw-step-title"
      data-testid="hardware-detection-step"
    >
      <h2 id="hw-step-title" className={styles.title}>
        {HARDWARE_STEP_TITLE}
      </h2>
      <p className={styles.description}>{HARDWARE_STEP_DESCRIPTION}</p>

      {status === 'detecting' || report === null ? (
        <p className={styles.detecting} role="status" data-testid="hw-detecting">
          {HARDWARE_DETECTING_LABEL}
        </p>
      ) : (
        <HardwareSummary report={report} />
      )}
    </section>
  )
}

function HardwareSummary({
  report,
}: {
  report: NonNullable<ReturnType<typeof useHardwareDetection>['report']>
}): JSX.Element {
  const view = toHardwareSummaryView(report)

  return (
    <>
      <dl className={styles.grid}>
        <Field label={AVAILABLE_RAM_FIELD_LABEL} value={view.availableRamLabel} testId="hw-available-ram" />
        <Field label={TOTAL_RAM_FIELD_LABEL} value={view.totalRamLabel} testId="hw-total-ram" />
        <Field label={AVX2_FIELD_LABEL} value={view.avx2Label} testId="hw-avx2" />
        <Field label={MODEL_TIER_FIELD_LABEL} value={view.tierLabel} testId="hw-tier" />
      </dl>
      {view.warning && (
        <p className={styles.warning} role="alert" data-testid="hw-warning">
          {view.warning}
        </p>
      )}
    </>
  )
}

function Field({
  label,
  value,
  testId,
}: {
  label: string
  value: string
  testId: string
}): JSX.Element {
  return (
    <div className={styles.field}>
      <dt className={styles.fieldLabel}>{label}</dt>
      <dd className={styles.fieldValue} data-testid={testId}>
        {value}
      </dd>
    </div>
  )
}
