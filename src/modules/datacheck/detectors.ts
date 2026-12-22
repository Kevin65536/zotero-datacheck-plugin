import type { FluentMessageId } from "../../../typings/i10n";

export interface AuditDetectorPreferenceDefinition {
  id: string;
  prefKey: string;
  titleL10nId: FluentMessageId;
  defaultEnabled: boolean;
  priority: 0 | 1 | 2;
  panelOnly: boolean;
}

export const CHECKS = [
  {
    id: "invalid-percentages",
    prefKey: "detectorInvalidPercentages",
    titleL10nId: "detector-title-invalid-percentages",
    defaultEnabled: true,
    priority: 0,
    panelOnly: false,
  },
  {
    id: "invalid-p-values",
    prefKey: "detectorInvalidPValues",
    titleL10nId: "detector-title-invalid-p-values",
    defaultEnabled: true,
    priority: 0,
    panelOnly: false,
  },
  {
    id: "interval",
    prefKey: "detectorInterval",
    titleL10nId: "detector-title-interval",
    defaultEnabled: true,
    priority: 0,
    panelOnly: true,
  },
  {
    id: "fraction",
    prefKey: "detectorFraction",
    titleL10nId: "detector-title-fraction",
    defaultEnabled: true,
    priority: 0,
    panelOnly: true,
  },
  {
    id: "total",
    prefKey: "detectorTotal",
    titleL10nId: "detector-title-total",
    defaultEnabled: true,
    priority: 0,
    panelOnly: false,
  },
  {
    id: "estimate-range",
    prefKey: "detectorEstimateRange",
    titleL10nId: "detector-title-estimate-range",
    defaultEnabled: true,
    priority: 1,
    panelOnly: false,
  },
  {
    id: "mse-root",
    prefKey: "detectorMseRoot",
    titleL10nId: "detector-title-mse-root",
    defaultEnabled: true,
    priority: 1,
    panelOnly: false,
  },
  {
    id: "average",
    prefKey: "detectorAverage",
    titleL10nId: "detector-title-average",
    defaultEnabled: false,
    priority: 1,
    panelOnly: false,
  },
  {
    id: "f1-score",
    prefKey: "detectorF1Score",
    titleL10nId: "detector-title-f1-score",
    defaultEnabled: false,
    priority: 1,
    panelOnly: false,
  },
  {
    id: "binary-accuracy",
    prefKey: "detectorBinaryAccuracy",
    titleL10nId: "detector-title-binary-accuracy",
    defaultEnabled: false,
    priority: 1,
    panelOnly: false,
  },
  {
    id: "rng-match",
    prefKey: "detectorRngMatch",
    titleL10nId: "detector-title-rng-match",
    defaultEnabled: false,
    priority: 1,
    panelOnly: false,
  },
  {
    id: "cross",
    prefKey: "detectorCross",
    titleL10nId: "detector-title-cross",
    defaultEnabled: true,
    priority: 1,
    panelOnly: true,
  },
  {
    id: "emphasis",
    prefKey: "detectorEmphasis",
    titleL10nId: "detector-title-emphasis",
    defaultEnabled: true,
    priority: 1,
    panelOnly: true,
  },
  {
    id: "duplicate-rows",
    prefKey: "detectorDuplicateRows",
    titleL10nId: "detector-title-duplicate-rows",
    defaultEnabled: true,
    priority: 1,
    panelOnly: false,
  },
  {
    id: "near-duplicate-rows",
    prefKey: "detectorNearDuplicateRows",
    titleL10nId: "detector-title-near-duplicate-rows",
    defaultEnabled: true,
    priority: 1,
    panelOnly: false,
  },
  {
    id: "duplicate-numeric-sequences",
    prefKey: "detectorDuplicateNumericSequences",
    titleL10nId: "detector-title-duplicate-numeric-sequences",
    defaultEnabled: true,
    priority: 1,
    panelOnly: false,
  },
  {
    id: "repeated-numeric-columns",
    prefKey: "detectorRepeatedNumericColumns",
    titleL10nId: "detector-title-repeated-numeric-columns",
    defaultEnabled: true,
    priority: 1,
    panelOnly: false,
  },
  {
    id: "repeat",
    prefKey: "detectorRepeat",
    titleL10nId: "detector-title-repeat",
    defaultEnabled: true,
    priority: 2,
    panelOnly: true,
  },
  {
    id: "spread-pattern",
    prefKey: "detectorSpreadPattern",
    titleL10nId: "detector-title-spread-pattern",
    defaultEnabled: false,
    priority: 2,
    panelOnly: false,
  },
  {
    id: "uniform-numeric-columns",
    prefKey: "detectorUniformNumericColumns",
    titleL10nId: "detector-title-uniform-numeric-columns",
    defaultEnabled: false,
    priority: 2,
    panelOnly: false,
  },
  {
    id: "low-variance-numeric-columns",
    prefKey: "detectorLowVarianceNumericColumns",
    titleL10nId: "detector-title-low-variance-numeric-columns",
    defaultEnabled: false,
    priority: 2,
    panelOnly: false,
  },
  {
    id: "benford-deviation",
    prefKey: "detectorBenfordDeviation",
    titleL10nId: "detector-title-benford-deviation",
    defaultEnabled: false,
    priority: 2,
    panelOnly: false,
  },
  {
    id: "second-digit-benford-deviation",
    prefKey: "detectorSecondDigitBenfordDeviation",
    titleL10nId: "detector-title-second-digit-benford-deviation",
    defaultEnabled: false,
    priority: 2,
    panelOnly: false,
  },
  {
    id: "terminal-digit-preference",
    prefKey: "detectorTerminalDigitPreference",
    titleL10nId: "detector-title-terminal-digit-preference",
    defaultEnabled: false,
    priority: 2,
    panelOnly: false,
  },
  {
    id: "rounding-heaping",
    prefKey: "detectorRoundingHeaping",
    titleL10nId: "detector-title-rounding-heaping",
    defaultEnabled: false,
    priority: 2,
    panelOnly: false,
  },
  {
    id: "p-value-threshold-clustering",
    prefKey: "detectorPValueThresholdClustering",
    titleL10nId: "detector-title-p-value-threshold-clustering",
    defaultEnabled: false,
    priority: 2,
    panelOnly: false,
  },
] as const satisfies readonly AuditDetectorPreferenceDefinition[];

type Check = (typeof CHECKS)[number];
export type CheckId = Check["id"];
export type SignalKind = Extract<Check, { panelOnly: true }>["id"];
export const AUDIT_DETECTOR_PREFERENCES = CHECKS.filter((d) => !d.panelOnly);
export type AuditDetectorId = (typeof AUDIT_DETECTOR_PREFERENCES)[number]["id"];
export type AuditDetectorPrefKey =
  (typeof AUDIT_DETECTOR_PREFERENCES)[number]["prefKey"];
export function getAuditDetectorPreferenceDefinition(detectorId: string) {
  return CHECKS.find((entry) => entry.id === detectorId);
}
export function priorityOf(id: string) {
  return getAuditDetectorPreferenceDefinition(id)?.priority ?? 2;
}
