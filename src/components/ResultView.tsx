import { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  OctagonAlert,
  ShieldAlert,
  Copy,
  Share2,
  RotateCcw,
  BookmarkCheck,
  Loader2,
  ScanEye,
  EyeOff,
} from 'lucide-react';
import {
  AiAnalysisResult,
  CaptureRole,
  CapturedImage,
  CheckStatus,
  FinalAssessment,
  LocalAnalysisResult,
  ManualChecklist,
} from '../types/scanner';
import { DENOMINATION_MAP, getEditionDisplayName } from '../data/iqdReference';
import { ChecklistPanel } from './ChecklistPanel';

interface ResultViewProps {
  assessment: FinalAssessment;
  localAnalysis: LocalAnalysisResult;
  aiAnalysis: AiAnalysisResult | null;
  aiAvailable: boolean;
  isRunningAi: boolean;
  aiError: string;
  images: Partial<Record<CaptureRole, CapturedImage>>;
  checklist: ManualChecklist;
  serialNumber: string;
  isDuplicateSerial: boolean;
  savedToHistory: boolean;
  onSerialChange: (value: string) => void;
  onChecklistChange: (next: ManualChecklist) => void;
  onRunAi: () => void;
  onSaveToHistory: () => void;
  onStartNewScan: () => void;
}

const ROLE_LABELS: Record<CaptureRole, string> = {
  front: 'الوجه الأمامي',
  back: 'الوجه الخلفي',
  backlight: 'إضاءة خلفية',
  tilt1: 'إمالة 1',
  tilt2: 'إمالة 2',
};

function StatusMeta({ status }: { status: CheckStatus }) {
  if (status === 'pass') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#15803D] whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5" />
        مقبول بصرياً
      </span>
    );
  }
  if (status === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B45309] whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5" />
        تحتاج مراجعة
      </span>
    );
  }
  if (status === 'fail') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626] whitespace-nowrap">
        <OctagonAlert className="h-3.5 w-3.5" />
        مؤشر خلل
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#52524E] whitespace-nowrap">
      <EyeOff className="h-3.5 w-3.5" />
      غير مرئي بالصورة
    </span>
  );
}

export function ResultView({
  assessment,
  localAnalysis,
  aiAnalysis,
  aiAvailable,
  isRunningAi,
  aiError,
  images,
  checklist,
  serialNumber,
  isDuplicateSerial,
  savedToHistory,
  onSerialChange,
  onChecklistChange,
  onRunAi,
  onSaveToHistory,
  onStartNewScan,
}: ResultViewProps) {
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const denomTitle =
    assessment.denominationAssumed !== 'unknown'
      ? DENOMINATION_MAP[assessment.denominationAssumed].titleAr
      : 'غير محددة تلقائياً';

  const editionTitle = getEditionDisplayName(assessment.editionAssumed);

  const verdictStyle = {
    good_match: {
      bg: 'bg-[#15803D]',
      text: 'text-white',
      border: 'border-[#15803D]',
      soft: 'bg-[#F0FDF4]',
      icon: CheckCircle2,
    },
    needs_review: {
      bg: 'bg-[#F5C400]',
      text: 'text-[#111111]',
      border: 'border-[#D4A700]',
      soft: 'bg-[#FEFCE8]',
      icon: AlertTriangle,
    },
    suspect: {
      bg: 'bg-[#DC2626]',
      text: 'text-white',
      border: 'border-[#DC2626]',
      soft: 'bg-[#FEF2F2]',
      icon: OctagonAlert,
    },
    critical: {
      bg: 'bg-[#7F1D1D]',
      text: 'text-white',
      border: 'border-[#7F1D1D]',
      soft: 'bg-[#FEF2F2]',
      icon: ShieldAlert,
    },
  }[assessment.verdict];

  const VerdictIcon = verdictStyle.icon;

  const buildSummaryText = () => {
    const lines = [
      `ملخص فحص الدينار العراقي — ${assessment.verdictLabel}`,
      `درجة التطابق والموثوقية البصرية: ${assessment.scorePercent}%`,
      `الفئة: ${denomTitle} · الإصدار: ${editionTitle}`,
      serialNumber.trim() ? `الرقم التسلسلي: ${serialNumber.trim()}${isDuplicateSerial ? ' (مكرر!)' : ''}` : null,
      assessment.failedItems.length > 0 ? `مؤشرات الخلل: ${assessment.failedItems.join(' | ')}` : null,
      assessment.missingItems.length > 0 ? `خطوات غير مكتملة: ${assessment.missingItems.join(' | ')}` : null,
      `ملاحظة: كاميرا الهاتف تفحص العلامات البصرية فقط ولا تُغني عن الفحص اللمسي أو أجهزة UV/MG/IR للمبالغ الكبيرة.`,
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setFeedbackMsg('تم نسخ ملخص النتيجة إلى الحافظة.');
    } catch {
      setFeedbackMsg('تعذر النسخ التلقائي — حدد النص يدوياً.');
    }
    window.setTimeout(() => setFeedbackMsg(''), 3000);
  };

  const handleShare = async () => {
    const text = buildSummaryText();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'ملخص فحص الدينار العراقي',
          text,
        });
        return;
      } catch {
        // Fallback to copy if share canceled/unsupported
      }
    }
    await handleCopy();
  };

  const capturedEntries = (Object.keys(images) as CaptureRole[])
    .map((role) => images[role])
    .filter((entry): entry is CapturedImage => Boolean(entry));

  return (
    <div className="space-y-6">
      {/* Main Verdict Card */}
      <div className={`overflow-hidden rounded-2xl border ${verdictStyle.border} bg-white`}>
        <div className={`${verdictStyle.bg} ${verdictStyle.text} p-5 sm:p-6`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <VerdictIcon className="h-8 w-8 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-extrabold leading-tight">
                  {assessment.verdictLabel}
                </h2>
                <p className="text-sm opacity-95 leading-relaxed">{assessment.verdictSubtitle}</p>
              </div>
            </div>

            <div className="flex items-baseline gap-1 shrink-0 tabular-nums">
              <span className="text-4xl font-extrabold">{assessment.scorePercent}</span>
              <span className="text-base font-bold">%</span>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Transparent metadata row (no pills) */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#52524E]">
            <span>
              الفئة: <strong className="text-[#111111]">{denomTitle}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              الإصدار: <strong className="text-[#111111]">{editionTitle}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              الصور المرفقة: <strong className="text-[#111111] tabular-nums">{capturedEntries.length}</strong>
            </span>
            {aiAnalysis && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  ثقة التحليل البصري: <strong className="text-[#111111] tabular-nums">{Math.round(aiAnalysis.confidence)}%</strong>
                </span>
              </>
            )}
          </div>

          <p className="rounded-xl bg-[#F8F8F6] px-4 py-3 text-sm font-medium text-[#111111] leading-relaxed">
            {assessment.recommendation}
          </p>

          {/* Reminder banner */}
          <p className="text-xs text-[#52524E] leading-relaxed">
            تنبيه المصداقية: لا يدّعي هذا التطبيق الجزم بأن الورقة "أصلية 100%" أو "مزورة 100%". الدرجة المئوية تعكس فقط تطابق المؤشرات المتاحة (البصرية + اليدوية). عند استلام مبالغ كبيرة، لا تستغنِ عن الفحص اللمسي أو أجهزة UV/MG/IR.
          </p>
        </div>
      </div>

      {/* Critical warnings & failed list */}
      {(assessment.failedItems.length > 0 || assessment.warnings.length > 0) && (
        <div className="space-y-3">
          {assessment.failedItems.length > 0 && (
            <div className="rounded-2xl border border-[#DC2626]/35 bg-[#FEF2F2] p-4 space-y-2">
              <p className="text-sm font-bold text-[#991B1B]">العلامات التي أظهرت خللاً:</p>
              <ul className="list-disc pr-5 space-y-1 text-sm text-[#7F1D1D]">
                {assessment.failedItems.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {assessment.warnings.length > 0 && (
            <div className="rounded-2xl border border-[#D4A700]/45 bg-[#FEFCE8] p-4 space-y-2">
              <p className="text-sm font-bold text-[#111111]">تنبيهات مهمة وقواعد تمييز:</p>
              <ul className="list-disc pr-5 space-y-1 text-sm text-[#3F3F3B]">
                {assessment.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Serial Number Tracking Input (live duplicate detection) */}
      <div className="rounded-2xl border border-[#E3E2DD] bg-white p-4 sm:p-5 space-y-3">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-[#111111]">فحص تكرار الرقم التسلسلي (اختياري)</h3>
          <p className="text-xs text-[#52524E]">
            أدخل الرقم التسلسلي لحفظه محلياً ومراقبة تكراره على ورقة أخرى. يدعم الأرقام العربية والإنجليزية.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={serialNumber}
            onChange={(e) => onSerialChange(e.target.value)}
            placeholder="مثال: AB12345678 أو ١٢٣٤٥٦٧٨"
            dir="ltr"
            className={`min-h-[48px] flex-1 rounded-xl border px-4 text-sm font-mono focus:outline-none focus:ring-2 ${
              isDuplicateSerial
                ? 'border-[#DC2626] bg-[#FEF2F2] text-[#7F1D1D] focus:ring-[#DC2626]/30'
                : 'border-[#E3E2DD] bg-[#F8F8F6] text-[#111111] focus:border-[#111111] focus:ring-[#F5C400]/50'
            }`}
          />
        </div>

        {isDuplicateSerial && (
          <div className="flex items-center gap-2 rounded-xl bg-[#7F1D1D] px-3.5 py-2.5 text-xs font-bold text-white">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            احتمال تزوير جماعي: هذا الرقم التسلسلي مسجّل مسبقاً لورقة أخرى في السجل أو الربطة!
          </div>
        )}

        {aiAnalysis && aiAnalysis.serialFrontReadings.length > 0 && (
          <p className="text-xs text-[#52524E]">
            قراءة مقترحة من الصورة: <span className="font-mono font-bold text-[#111111]" dir="ltr">{aiAnalysis.serialFrontReadings.join(' , ')}</span>
          </p>
        )}
      </div>

      {/* Captured thumbnails & Tilt HSV comparison */}
      {capturedEntries.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-[#111111]">الصور الملتقطة ومقاييس الرؤية المحلية</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {capturedEntries.map((entry) => (
              <div key={entry.role} className="overflow-hidden rounded-xl border border-[#E3E2DD] bg-white">
                <div className="aspect-[16/10] bg-black overflow-hidden">
                  <img
                    src={entry.thumbnailUrl}
                    alt={ROLE_LABELS[entry.role]}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="p-2.5 space-y-0.5 text-[11px]">
                  <p className="font-bold text-[#111111]">{ROLE_LABELS[entry.role]}</p>
                  <p className="text-[#52524E] tabular-nums">
                    حدة: {entry.quality.sharpness} · سطوع: {entry.quality.brightness}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {localAnalysis.tiltDelta && (
            <div className="rounded-xl border border-[#E3E2DD] bg-white p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div>
                <p className="text-xs text-[#52524E]">متوسط تغيّر اللون (Hue)</p>
                <p className="text-lg font-extrabold text-[#111111] tabular-nums" dir="ltr">
                  {localAnalysis.tiltDelta.meanHueShift}°
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52524E]">تغيّر منطقة SPARK</p>
                <p className="text-lg font-extrabold text-[#111111] tabular-nums">
                  {localAnalysis.tiltDelta.sparkRegionShift}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52524E]">تغيّر خيط الأمان</p>
                <p className="text-lg font-extrabold text-[#111111] tabular-nums">
                  {localAnalysis.tiltDelta.threadRegionShift}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52524E]">التغيّر الإجمالي</p>
                <p className="text-lg font-extrabold text-[#111111] tabular-nums">
                  {localAnalysis.tiltDelta.overallShift}%
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional Visual AI trigger / results */}
      <div className="rounded-2xl border border-[#E3E2DD] bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold text-[#111111]">التحليل البصري المتقدم (ذكاء اصطناعي)</h3>
            <p className="text-xs text-[#52524E]">
              يفحص الطباعة والزخارف والإصدار والرقم التسلسلي؛ ولا يقيّم الملمس أو UV أو MG من الصورة.
            </p>
          </div>
          {!aiAnalysis && (
            <button
              type="button"
              onClick={onRunAi}
              disabled={isRunningAi || !aiAvailable}
              className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F5C400] px-4 py-2 text-xs font-bold text-[#111111] transition hover:bg-[#E0B200] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {isRunningAi ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanEye className="h-4 w-4" />}
              {isRunningAi
                ? 'جاري التحليل البصري…'
                : aiAvailable
                  ? 'تشغيل التحليل البصري'
                  : 'غير متوفر حالياً'}
            </button>
          )}
        </div>

        {aiError && (
          <div className="flex items-center gap-2 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#7F1D1D]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{aiError}</span>
          </div>
        )}

        {aiAnalysis && (
          <div className="space-y-3">
            <p className="rounded-xl bg-[#F8F8F6] px-4 py-3 text-sm text-[#111111] leading-relaxed">
              {aiAnalysis.summaryAr}
            </p>

            <div className="divide-y divide-[#E3E2DD] rounded-xl border border-[#E3E2DD]">
              {aiAnalysis.checks.map((chk) => (
                <div key={chk.id} className="flex flex-col gap-1 p-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-[#111111]">{chk.label}</p>
                    <p className="text-xs text-[#52524E]">{chk.reason}</p>
                  </div>
                  <div className="shrink-0">
                    <StatusMeta status={chk.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Manual Verification Checklist */}
      <ChecklistPanel
        checklist={checklist}
        onChange={onChecklistChange}
        denomination={assessment.denominationAssumed}
        edition={assessment.editionAssumed}
      />

      {/* Transparent Score Breakdown Table */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-[#111111]">تفاصيل حساب الدرجة (بشفافية كاملة)</h3>
        <div className="divide-y divide-[#E3E2DD] rounded-2xl border border-[#E3E2DD] bg-white overflow-hidden">
          {assessment.breakdown.map((item) => (
            <div key={item.key} className="p-3.5 sm:p-4 flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-[#111111]">{item.label}</p>
                  <span className="text-[11px] text-[#52524E] tabular-nums">
                    وزن {item.weight}
                  </span>
                </div>
                <p className="text-xs text-[#52524E] leading-relaxed">{item.reason}</p>
              </div>
              <div className="shrink-0 sm:text-left">
                <StatusMeta status={item.status} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Missing steps callout */}
      {assessment.missingItems.length > 0 && (
        <div className="rounded-xl border border-[#E3E2DD] bg-white p-4 space-y-1.5">
          <p className="text-xs font-bold text-[#111111]">خطوات إضافية لرفع دقة التقييم:</p>
          <p className="text-xs text-[#52524E] leading-relaxed">
            {assessment.missingItems.join(' · ')}
          </p>
        </div>
      )}

      {/* Action Footer */}
      <div className="space-y-2.5 pt-2">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onSaveToHistory}
            disabled={savedToHistory}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#111111] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#2a2a2a] disabled:bg-[#15803D] cursor-pointer"
          >
            <BookmarkCheck className="h-4 w-4 text-[#F5C400]" />
            {savedToHistory ? 'تم الحفظ في سجل الفحص' : 'حفظ النتيجة في السجل المحلي'}
          </button>

          <button
            type="button"
            onClick={onStartNewScan}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F5C400] px-5 py-3 text-sm font-bold text-[#111111] transition hover:bg-[#E0B200] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            فحص ورقة جديدة
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#E3E2DD] bg-white px-4 py-2 text-xs font-bold text-[#111111] hover:bg-[#F3F2EE] cursor-pointer"
          >
            <Copy className="h-4 w-4" />
            نسخ الملخص
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#E3E2DD] bg-white px-4 py-2 text-xs font-bold text-[#111111] hover:bg-[#F3F2EE] cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            مشاركة النتيجة
          </button>
        </div>

        {feedbackMsg && (
          <p className="text-center text-xs font-bold text-[#15803D]">{feedbackMsg}</p>
        )}
      </div>
    </div>
  );
}
