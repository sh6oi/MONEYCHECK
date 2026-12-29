export type DenominationValue = '250' | '500' | '1000' | '5000' | '10000' | '25000' | '50000';
export type DenominationChoice = 'auto' | DenominationValue;

export type EditionKey = '2003_old' | '2013_2018_enhanced' | 'newer' | 'unknown';

export type ScanMode = 'quick' | 'advanced';
export type CaptureRole = 'front' | 'back' | 'backlight' | 'tilt1' | 'tilt2';

export type CheckStatus = 'pass' | 'warning' | 'fail' | 'not_visible';

export interface ImageQualityReport {
  width: number;
  height: number;
  sharpness: number; // Laplacian variance heuristic
  brightness: number; // 0..255 mean luminance
  glareRatio: number; // 0..1 fraction of pixels near saturated white
  darkRatio: number; // 0..1 fraction of very dark pixels
  status: 'good' | 'warning' | 'rejected';
  issues: string[];
  guidance: string;
}

export interface AspectRatioReport {
  estimatedRatio: number | null;
  targetRatio: number | null;
  deviationPercent: number | null;
  detectedConfidence: number; // 0..1
  status: CheckStatus;
  reason: string;
}

export interface PatchAnomaly {
  region: string;
  xNorm: number;
  yNorm: number;
  contrastDrop: number;
}

export interface FourHolesReport {
  status: CheckStatus;
  anomalies: PatchAnomaly[];
  reason: string;
}

export interface TiltDeltaReport {
  meanHueShift: number; // degrees 0..180
  meanSatShift: number; // 0..1
  sparkRegionShift: number; // combined HSV delta metric 0..100
  threadRegionShift: number; // combined HSV delta metric 0..100
  overallShift: number; // 0..100
  status: CheckStatus;
  reason: string;
}

export interface LocalAnalysisResult {
  qualityByRole: Partial<Record<CaptureRole, ImageQualityReport>>;
  aspectRatio: AspectRatioReport;
  colorUniformity: {
    status: CheckStatus;
    saturationMean: number;
    channelBalance: number;
    reason: string;
  };
  fourHoles: FourHolesReport;
  backlightVisibility: {
    status: CheckStatus;
    translucencyScore: number;
    reason: string;
  } | null;
  tiltDelta: TiltDeltaReport | null;
}

export interface AiCheckItem {
  id: string;
  label: string;
  category: 'optical' | 'backlight' | 'tilt' | 'serial' | 'condition' | 'non_optical';
  status: CheckStatus;
  reason: string;
}

export interface AiAnalysisResult {
  detectedDenomination: DenominationValue | 'unknown';
  detectedEdition: EditionKey;
  confidence: number;
  serialMatchStatus: CheckStatus;
  serialFrontReadings: string[];
  fourHolesSuspicion: 'none_visible' | 'possible' | 'high';
  trimmingAndPrintQuality: CheckStatus;
  checks: AiCheckItem[];
  summaryAr: string;
  model?: string;
}

export interface CapturedImage {
  role: CaptureRole;
  dataUrl: string;
  thumbnailUrl: string;
  mimeType: string;
  quality: ImageQualityReport;
  capturedAt: number;
}

export interface ManualChecklist {
  paperFeel: boolean | null;
  tactileMarks: boolean | null;
  serialMatch: boolean | null;
  noFourHoles: boolean | null;
  uvCheck: boolean | null; // optional
}

export type VerdictCode = 'good_match' | 'needs_review' | 'suspect' | 'critical';

export interface ScoreBreakdownItem {
  key: string;
  label: string;
  status: CheckStatus;
  weight: number;
  contribution: number;
  source: 'local' | 'ai' | 'manual' | 'serial';
  reason: string;
}

export interface FinalAssessment {
  verdict: VerdictCode;
  verdictLabel: string;
  verdictSubtitle: string;
  scorePercent: number;
  isCriticalDuplicate: boolean;
  isCriticalFourHoles: boolean;
  editionAssumed: EditionKey;
  denominationAssumed: DenominationValue | 'unknown';
  breakdown: ScoreBreakdownItem[];
  missingItems: string[];
  failedItems: string[];
  warnings: string[];
  recommendation: string;
}

export interface ScanRecord {
  id: string;
  timestamp: number;
  mode: ScanMode;
  selectedDenomination: DenominationChoice;
  detectedDenomination: DenominationValue | 'unknown';
  editionAssumed: EditionKey;
  serialNumber: string;
  verdict: VerdictCode;
  verdictLabel: string;
  scorePercent: number;
  thumbnailUrl: string;
  aiUsed: boolean;
  isDuplicateSerial: boolean;
  summaryNote: string;
}

export interface BundleSerialEntry {
  id: string;
  serial: string;
  normalized: string;
  denomination: DenominationChoice;
  addedAt: number;
  isDuplicate: boolean;
}
