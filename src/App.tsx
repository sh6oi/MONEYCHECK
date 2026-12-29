import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Camera,
  History,
  BookOpen,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Loader2,
  ScanEye,
  Zap,
  Layers,
} from 'lucide-react';
import {
  AiAnalysisResult,
  BundleSerialEntry,
  CaptureRole,
  CapturedImage,
  DenominationChoice,
  DenominationValue,
  LocalAnalysisResult,
  ManualChecklist,
  ScanMode,
  ScanRecord,
} from './types/scanner';
import {
  DENOMINATION_MAP,
  IQD_REFERENCE_DATABASE,
  getActiveEdition,
} from './data/iqdReference';
import { compressForAi, runLocalAnalysis } from './utils/imageAnalysis';
import { computeFinalAssessment } from './utils/scoring';
import {
  addBundleSerial,
  addScanRecord,
  checkSerialDuplicate,
  clearBundleEntries,
  clearHistory,
  deleteScanRecord,
  loadBundleEntries,
  loadHistory,
  removeBundleEntry,
} from './utils/storage';
import { CameraScanner } from './components/CameraScanner';
import { BanknoteDiagram } from './components/BanknoteDiagram';
import { ResultView } from './components/ResultView';
import { HistoryBundleView } from './components/HistoryBundleView';
import { ReferenceGuideView } from './components/ReferenceGuideView';

type ActiveTab = 'scan' | 'history' | 'guide';

const EMPTY_CHECKLIST: ManualChecklist = {
  paperFeel: null,
  tactileMarks: null,
  serialMatch: null,
  noFourHoles: null,
  uvCheck: null,
};

interface StepDefinition {
  key: 'front' | 'back' | 'backlight' | 'tilt';
  label: string;
  shortLabel: string;
  instruction: string;
}

const ADVANCED_STEPS: StepDefinition[] = [
  {
    key: 'front',
    label: '1. الوجه الأمامي (إضاءة مباشرة)',
    shortLabel: 'الأمامي',
    instruction:
      'ضع الوجه الأمامي للورقة مسطحاً داخل الإطار تحت إضاءة متوازنة لفحص الأبعاد، الألوان، حدة الطباعة، الرقم التسلسلي، وآثار الثقوب الأربعة.',
  },
  {
    key: 'back',
    label: '2. الوجه الخلفي (إضاءة مباشرة)',
    shortLabel: 'الخلفي',
    instruction:
      'اقلب الورقة والتقط الوجه الخلفي للتأكد من تطابقه مع الفئة والإصدار الأماميين وتناسق جودة الطباعة والزخارف.',
  },
  {
    key: 'backlight',
    label: '3. فحص الإضاءة الخلفية (Backlight)',
    shortLabel: 'الضوء الخلفي',
    instruction:
      'ارفع الورقة أمام مصدر ضوء قوي (شباك أو مصباح أبيض) والتقطها لإظهار رأس الحصان المائي، الرقم 50000 المضيء، خيط الأمان الداخلي، والعلامة المتطابقة.',
  },
  {
    key: 'tilt',
    label: '4. فحص الإمالة واللون المتغير (Tilt Test)',
    shortLabel: 'الإمالة',
    instruction:
      'يلتقط التطبيق صورتين بفارق 3 ثوانٍ أثناء إمالة الورقة نحو الضوء لقياس تغيّر اللون (HSV Delta) في منطقة SPARK وخيط الأمان العريض RollingStar.',
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('scan');
  const [scanMode, setScanMode] = useState<ScanMode>('quick');
  const [selectedDenom, setSelectedDenom] = useState<DenominationChoice>('auto');
  const [stepIndex, setStepIndex] = useState(0);
  const [viewPhase, setViewPhase] = useState<'capture' | 'analyzing' | 'result'>('capture');

  const [captures, setCaptures] = useState<Partial<Record<CaptureRole, CapturedImage>>>({});
  const [localAnalysis, setLocalAnalysis] = useState<LocalAnalysisResult | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AiAnalysisResult | null>(null);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [useAiAutomatically, setUseAiAutomatically] = useState(true);
  const [isRunningAi, setIsRunningAi] = useState(false);
  const [aiError, setAiError] = useState('');

  const [checklist, setChecklist] = useState<ManualChecklist>(EMPTY_CHECKLIST);
  const [serialNumber, setSerialNumber] = useState('');
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);

  const [history, setHistory] = useState<ScanRecord[]>(() => loadHistory());
  const [bundleEntries, setBundleEntries] = useState<BundleSerialEntry[]>(() => loadBundleEntries());

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.aiAvailable === 'boolean') {
          setAiAvailable(data.aiAvailable);
        }
      })
      .catch(() => {
        setAiAvailable(false);
      });
  }, []);

  const currentStep = scanMode === 'quick' ? ADVANCED_STEPS[0] : ADVANCED_STEPS[stepIndex];

  const duplicateCheck = useMemo(
    () => checkSerialDuplicate(serialNumber, savedRecordId ?? undefined),
    [serialNumber, savedRecordId]
  );

  const assessment = useMemo(() => {
    if (!localAnalysis) return null;
    return computeFinalAssessment({
      mode: scanMode,
      selectedDenomination: selectedDenom,
      local: localAnalysis,
      ai: aiAnalysis,
      checklist,
      isDuplicateSerial: duplicateCheck.isDuplicate,
      serialNumber,
    });
  }, [scanMode, selectedDenom, localAnalysis, aiAnalysis, checklist, duplicateCheck.isDuplicate, serialNumber]);

  const callServerAi = useCallback(
    async (
      imagesMap: Partial<Record<CaptureRole, CapturedImage>>,
      denomChoice: DenominationChoice,
      mode: ScanMode,
      serial: string
    ) => {
      setIsRunningAi(true);
      setAiError('');
      try {
        const roles: CaptureRole[] = ['front', 'back', 'backlight', 'tilt1', 'tilt2'];
        const payloadImages: Array<{ role: CaptureRole; mimeType: string; base64: string }> = [];

        for (const role of roles) {
          const entry = imagesMap[role];
          if (!entry) continue;
          const compressed = await compressForAi(entry.dataUrl);
          payloadImages.push({
            role,
            mimeType: compressed.mimeType,
            base64: compressed.base64,
          });
        }

        if (payloadImages.length === 0) {
          throw new Error('لا توجد صور لإرسالها للتحليل البصري.');
        }

        const resp = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            images: payloadImages,
            selectedDenomination: denomChoice,
            mode,
            userSerial: serial.trim(),
          }),
        });

        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.analysis) {
          throw new Error(data?.error || 'تعذر إتمام التحليل البصري عبر الخادم.');
        }

        const parsed = data.analysis as AiAnalysisResult;
        setAiAnalysis({ ...parsed, model: data.model });
        if (
          denomChoice === 'auto' &&
          parsed.detectedDenomination &&
          parsed.detectedDenomination !== 'unknown'
        ) {
          setSelectedDenom(parsed.detectedDenomination);
        }
      } catch (err: unknown) {
        setAiError(err instanceof Error ? err.message : 'فشل الاتصال بخدمة التحليل البصري.');
      } finally {
        setIsRunningAi(false);
      }
    },
    []
  );

  const finalizeScan = useCallback(
    async (nextCaptures: Partial<Record<CaptureRole, CapturedImage>>) => {
      if (!nextCaptures.front) return;
      setViewPhase('analyzing');
      setAiError('');
      setSavedRecordId(null);

      try {
        const local = await runLocalAnalysis({
          images: nextCaptures,
          selectedDenomination: selectedDenom,
        });
        setLocalAnalysis(local);
        setViewPhase('result');

        if (aiAvailable && useAiAutomatically) {
          void callServerAi(nextCaptures, selectedDenom, scanMode, serialNumber);
        }
      } catch {
        setAiError('تعذر إكمال التحليل المحلي للصور. أعد المحاولة بصورة أوضح.');
        setViewPhase('capture');
      }
    },
    [selectedDenom, aiAvailable, useAiAutomatically, callServerAi, scanMode, serialNumber]
  );

  const handleSingleCapture = (image: CapturedImage) => {
    const next = { ...captures, [image.role]: image };
    setCaptures(next);

    if (scanMode === 'quick') {
      void finalizeScan(next);
      return;
    }

    if (stepIndex < ADVANCED_STEPS.length - 1) {
      setStepIndex((prev) => prev + 1);
    } else {
      void finalizeScan(next);
    }
  };

  const handleTiltBothCapture = (tilt1: CapturedImage, tilt2: CapturedImage) => {
    const next = { ...captures, tilt1, tilt2 };
    setCaptures(next);
    void finalizeScan(next);
  };

  const resetScan = (newDenom?: DenominationChoice) => {
    setCaptures({});
    setLocalAnalysis(null);
    setAiAnalysis(null);
    setAiError('');
    setChecklist(EMPTY_CHECKLIST);
    setSerialNumber('');
    setSavedRecordId(null);
    setStepIndex(0);
    setViewPhase('capture');
    if (newDenom) setSelectedDenom(newDenom);
  };

  const handleSaveToHistory = () => {
    if (!assessment || !captures.front || savedRecordId) return;
    const id = `scan_${Date.now()}`;
    const record: ScanRecord = {
      id,
      timestamp: Date.now(),
      mode: scanMode,
      selectedDenomination: selectedDenom,
      detectedDenomination: assessment.denominationAssumed,
      editionAssumed: assessment.editionAssumed,
      serialNumber: serialNumber.trim(),
      verdict: assessment.verdict,
      verdictLabel: assessment.verdictLabel,
      scorePercent: assessment.scorePercent,
      thumbnailUrl: captures.front.thumbnailUrl,
      aiUsed: Boolean(aiAnalysis),
      isDuplicateSerial: duplicateCheck.isDuplicate,
      summaryNote: assessment.verdictSubtitle,
    };
    const updated = addScanRecord(record);
    setHistory(updated);
    setSavedRecordId(id);
  };

  const handleSelectDenomFromGuide = (denom: DenominationValue) => {
    resetScan(denom);
    setActiveTab('scan');
  };

  const previewSpec =
    selectedDenom !== 'auto' ? DENOMINATION_MAP[selectedDenom] : DENOMINATION_MAP['50000'];
  const previewEdition = getActiveEdition(previewSpec.value);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#111111]">
      {/* Compact High-Contrast Top Bar (single row, 3 zones) */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#E3E2DD] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('scan')}
            className="text-lg font-extrabold tracking-tight text-[#111111] whitespace-nowrap shrink-0 cursor-pointer"
          >
            كاشف الدينار
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('scan')}
              className={`py-1 whitespace-nowrap shrink-0 transition cursor-pointer ${
                activeTab === 'scan'
                  ? 'text-[#111111] border-b-2 border-[#F5C400]'
                  : 'text-[#52524E] hover:text-[#111111]'
              }`}
            >
              فحص الورقة
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`py-1 whitespace-nowrap shrink-0 transition cursor-pointer ${
                activeTab === 'history'
                  ? 'text-[#111111] border-b-2 border-[#F5C400]'
                  : 'text-[#52524E] hover:text-[#111111]'
              }`}
            >
              السجل والربطة
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`py-1 whitespace-nowrap shrink-0 transition cursor-pointer ${
                activeTab === 'guide'
                  ? 'text-[#111111] border-b-2 border-[#F5C400]'
                  : 'text-[#52524E] hover:text-[#111111]'
              }`}
            >
              دليل الفئات
            </button>
          </nav>

          <button
            type="button"
            onClick={() => {
              resetScan();
              setActiveTab('scan');
            }}
            className="min-h-[38px] rounded-lg bg-[#111111] px-4 py-1.5 text-xs font-bold text-[#F5C400] transition hover:bg-[#2a2a2a] whitespace-nowrap shrink-0 cursor-pointer"
          >
            فحص جديد
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-7 pb-24 md:pb-10">
        {activeTab === 'scan' && (
          <div className="space-y-6">
            {/* Credibility Notice */}
            <div className="flex items-start gap-3 rounded-2xl border border-[#D4A700]/45 bg-[#FEFCE8] px-4 py-3 text-xs sm:text-sm text-[#111111]">
              <AlertTriangle className="h-5 w-5 shrink-0 text-[#B45309] mt-0.5" />
              <p className="leading-relaxed">
                <strong>تنبيه المصداقية:</strong> كاميرا الهاتف وحدها تفحص العلامات البصرية فقط ولا تُغني عن الفحص اللمسي أو أجهزة <span className="font-mono font-bold" dir="ltr">UV / MG / IR</span> عند استلام مبالغ كبيرة. النتيجة هي <strong>تقييم مخاطر ودرجة تطابق بصري</strong> مدعومة بالأسباب، وليست حكماً قاطعاً 100%.
              </p>
            </div>

            {viewPhase === 'analyzing' && (
              <div className="rounded-2xl border border-[#E3E2DD] bg-white p-12 text-center space-y-3">
                <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#111111]" />
                <h2 className="text-lg font-extrabold text-[#111111]">جاري تحليل الصور محلياً…</h2>
                <p className="text-sm text-[#52524E]">
                  يُفحص الآن وضوح الطباعة، نسبة الأبعاد، تناسق الألوان، وبقع الثقوب المحتملة داخل متصفحك.
                </p>
              </div>
            )}

            {viewPhase === 'result' && assessment && localAnalysis && (
              <ResultView
                assessment={assessment}
                localAnalysis={localAnalysis}
                aiAnalysis={aiAnalysis}
                aiAvailable={aiAvailable}
                isRunningAi={isRunningAi}
                aiError={aiError}
                images={captures}
                checklist={checklist}
                serialNumber={serialNumber}
                isDuplicateSerial={duplicateCheck.isDuplicate}
                savedToHistory={Boolean(savedRecordId)}
                onSerialChange={setSerialNumber}
                onChecklistChange={setChecklist}
                onRunAi={() => callServerAi(captures, selectedDenom, scanMode, serialNumber)}
                onSaveToHistory={handleSaveToHistory}
                onStartNewScan={() => resetScan()}
              />
            )}

            {viewPhase === 'capture' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
                {/* Primary Scan Workspace */}
                <section className="space-y-5">
                  <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111111] leading-tight">
                      فحص الأوراق النقدية العراقية
                    </h1>
                    <p className="text-sm text-[#52524E]">
                      اختر وضع الفحص وحدّد الفئة لضبط الإطار التوجيهي على المقاس الصحيح للورقة.
                    </p>
                  </div>

                  {/* Mode Switcher */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setScanMode('quick');
                        setStepIndex(0);
                      }}
                      className={`flex min-h-[58px] items-center gap-3 rounded-2xl border p-3.5 text-right transition cursor-pointer ${
                        scanMode === 'quick'
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#E3E2DD] bg-white text-[#111111] hover:border-[#111111]/40'
                      }`}
                    >
                      <Zap
                        className={`h-5 w-5 shrink-0 ${
                          scanMode === 'quick' ? 'text-[#F5C400]' : 'text-[#52524E]'
                        }`}
                      />
                      <div>
                        <p className="text-sm font-bold">فحص سريع (صورة واحدة)</p>
                        <p
                          className={`text-[11px] ${
                            scanMode === 'quick' ? 'text-white/75' : 'text-[#52524E]'
                          }`}
                        >
                          الوجه الأمامي فقط لفحص أولي وتحديد الفئة
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setScanMode('advanced');
                        setStepIndex(0);
                      }}
                      className={`flex min-h-[58px] items-center gap-3 rounded-2xl border p-3.5 text-right transition cursor-pointer ${
                        scanMode === 'advanced'
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#E3E2DD] bg-white text-[#111111] hover:border-[#111111]/40'
                      }`}
                    >
                      <Layers
                        className={`h-5 w-5 shrink-0 ${
                          scanMode === 'advanced' ? 'text-[#F5C400]' : 'text-[#52524E]'
                        }`}
                      />
                      <div>
                        <p className="text-sm font-bold">فحص متقدم دقيق (4 خطوات)</p>
                        <p
                          className={`text-[11px] ${
                            scanMode === 'advanced' ? 'text-white/75' : 'text-[#52524E]'
                          }`}
                        >
                          أمامي · خلفي · إضاءة خلفية · اختبار الإمالة
                        </p>
                      </div>
                    </button>
                  </div>

                  {/* Denomination Selector + AI Toggle */}
                  <div className="rounded-2xl border border-[#E3E2DD] bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="denom-select" className="text-sm font-bold text-[#111111]">
                        الفئة (تضبط نسبة الإطار التوجيهي تلقائياً)
                      </label>
                      {aiAvailable && (
                        <button
                          type="button"
                          onClick={() => setUseAiAutomatically((v) => !v)}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition cursor-pointer ${
                            useAiAutomatically
                              ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D]'
                              : 'border-[#E3E2DD] bg-[#F8F8F6] text-[#52524E]'
                          }`}
                        >
                          <ScanEye className="h-3.5 w-3.5" />
                          {useAiAutomatically ? 'التحليل البصري الإضافي: مفعّل' : 'التحليل المحلي فقط'}
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedDenom('auto')}
                        className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                          selectedDenom === 'auto'
                            ? 'border-[#111111] bg-[#F5C400] text-[#111111]'
                            : 'border-[#E3E2DD] bg-[#F8F8F6] text-[#111111] hover:bg-[#ecebe6]'
                        }`}
                      >
                        تعرف تلقائي
                      </button>
                      {IQD_REFERENCE_DATABASE.map((d) => (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => setSelectedDenom(d.value)}
                          className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold tabular-nums transition cursor-pointer whitespace-nowrap ${
                            selectedDenom === d.value
                              ? 'border-[#111111] bg-[#F5C400] text-[#111111]'
                              : 'border-[#E3E2DD] bg-[#F8F8F6] text-[#111111] hover:bg-[#ecebe6]'
                          }`}
                        >
                          {Number(d.value).toLocaleString('en-US')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 4-Step Progress Strip (Advanced Mode) */}
                  {scanMode === 'advanced' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-4 gap-1.5">
                        {ADVANCED_STEPS.map((st, idx) => {
                          const isDone =
                            st.key === 'tilt'
                              ? Boolean(captures.tilt1 && captures.tilt2)
                              : Boolean(captures[st.key]);
                          const isCurrent = idx === stepIndex;
                          return (
                            <button
                              key={st.key}
                              type="button"
                              onClick={() => setStepIndex(idx)}
                              className={`min-h-[46px] rounded-xl border px-2 py-1.5 text-center transition cursor-pointer ${
                                isCurrent
                                  ? 'border-[#111111] bg-[#111111] text-[#F5C400]'
                                  : isDone
                                    ? 'border-[#15803D]/40 bg-[#F0FDF4] text-[#15803D]'
                                    : 'border-[#E3E2DD] bg-white text-[#52524E]'
                              }`}
                            >
                              <div className="flex items-center justify-center gap-1 text-[11px] font-bold">
                                {isDone && !isCurrent && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                                <span className="truncate">{st.shortLabel}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Early Finish / Step Nav */}
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                          disabled={stepIndex === 0}
                          className="inline-flex min-h-[38px] items-center gap-1 font-bold text-[#111111] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                          الخطوة السابقة
                        </button>

                        {captures.front && (
                          <button
                            type="button"
                            onClick={() => finalizeScan(captures)}
                            className="inline-flex min-h-[38px] items-center gap-1 font-bold text-[#15803D] hover:underline cursor-pointer"
                          >
                            عرض النتيجة بالصور الحالية
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Camera Scanner Box */}
                  <div className="rounded-2xl border border-[#E3E2DD] bg-white p-4 sm:p-5">
                    <CameraScanner
                      role={currentStep.key === 'tilt' ? 'tilt1' : currentStep.key}
                      title={currentStep.label}
                      instruction={currentStep.instruction}
                      selectedDenomination={selectedDenom}
                      isTiltStep={currentStep.key === 'tilt'}
                      existingTilt1={captures.tilt1 ?? null}
                      onCaptureComplete={handleSingleCapture}
                      onTiltBothComplete={handleTiltBothCapture}
                    />
                  </div>
                </section>

                {/* Reference Side Column (Desktop sticky / Mobile stacked below) */}
                <aside className="space-y-4 lg:sticky lg:top-20">
                  <div className="rounded-2xl border border-[#E3E2DD] bg-white p-4 space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-sm font-extrabold text-[#111111]">
                        {selectedDenom === 'auto'
                          ? 'مثال مرجعي (50,000 دينار)'
                          : `مخطط فئة ${previewSpec.titleAr}`}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('guide')}
                        className="text-xs font-bold text-[#111111] underline underline-offset-4 cursor-pointer"
                      >
                        كل الفئات
                      </button>
                    </div>

                    {previewEdition && (
                      <BanknoteDiagram spec={previewSpec} edition={previewEdition} compact />
                    )}

                    {previewSpec.specialSizeWarning && (
                      <p className="text-[11px] leading-relaxed font-medium text-[#B45309]">
                        {previewSpec.specialSizeWarning}
                      </p>
                    )}
                  </div>

                  {/* Four-Holes Scam Reminder */}
                  <div className="rounded-2xl border border-[#DC2626]/35 bg-[#FEF2F2] p-4 space-y-2">
                    <div className="flex items-center gap-2 text-[#991B1B]">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      <h3 className="text-xs font-extrabold">تحذير: الأوراق المثقَّبة (4 ثقوب)</h3>
                    </div>
                    <p className="text-xs leading-relaxed text-[#7F1D1D]">
                      أوراق أصلية الخامة أُبطلت وسُرقت من فرع الموصل بعد 2014 ثم تُرمَّم ثقوبها وتُباع. راقب الأركان والوسط أمام الضوء دائماً لأنها تُصادر بالمصارف.
                    </p>
                  </div>

                  {/* 2003 Legal Tender Reminder */}
                  <div className="rounded-2xl border border-[#E3E2DD] bg-white p-4 space-y-1.5">
                    <h3 className="text-xs font-extrabold text-[#111111]">ملاحظة الإصدارات القديمة (2003)</h3>
                    <p className="text-xs leading-relaxed text-[#52524E]">
                      لا تزال أوراق 2003 متداولة قانونياً؛ غياب حبر SPARK أو الأشرطة البارزة عليها لا يعني أنها مزورة. وبعض طبعات 2018+ تحمل اسم المحافظ مطبوعاً بدلاً من التوقيع اليدوي.
                    </p>
                  </div>
                </aside>
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <HistoryBundleView
            history={history}
            bundleEntries={bundleEntries}
            onDeleteHistoryItem={(id) => setHistory(deleteScanRecord(id))}
            onClearHistory={() => {
              clearHistory();
              setHistory([]);
            }}
            onAddBundleSerial={(serial, denom) => {
              const res = addBundleSerial(serial, denom);
              setBundleEntries(res.entries);
              return res.added;
            }}
            onRemoveBundleEntry={(id) => setBundleEntries(removeBundleEntry(id))}
            onClearBundle={() => {
              clearBundleEntries();
              setBundleEntries([]);
            }}
          />
        )}

        {activeTab === 'guide' && (
          <ReferenceGuideView onSelectForScan={handleSelectDenomFromGuide} />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="التنقل الرئيسي"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#E3E2DD] bg-white/95 backdrop-blur-md md:hidden pb-safe"
      >
        <div className="grid grid-cols-3 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('scan')}
            className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-bold transition cursor-pointer ${
              activeTab === 'scan' ? 'text-[#111111]' : 'text-[#52524E]'
            }`}
          >
            <Camera
              className={`h-5 w-5 ${activeTab === 'scan' ? 'text-[#B48A00]' : ''}`}
            />
            <span>الفحص</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-bold transition cursor-pointer ${
              activeTab === 'history' ? 'text-[#111111]' : 'text-[#52524E]'
            }`}
          >
            <History
              className={`h-5 w-5 ${activeTab === 'history' ? 'text-[#B48A00]' : ''}`}
            />
            <span>السجل والربطة</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-bold transition cursor-pointer ${
              activeTab === 'guide' ? 'text-[#111111]' : 'text-[#52524E]'
            }`}
          >
            <BookOpen
              className={`h-5 w-5 ${activeTab === 'guide' ? 'text-[#B48A00]' : ''}`}
            />
            <span>دليل الفئات</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
