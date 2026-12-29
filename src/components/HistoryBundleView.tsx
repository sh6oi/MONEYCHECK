import { useState } from 'react';
import {
  Trash2,
  Copy,
  ShieldAlert,
  Plus,
  CheckCircle2,
  AlertTriangle,
  OctagonAlert,
  History,
  Layers,
} from 'lucide-react';
import {
  BundleSerialEntry,
  DenominationChoice,
  ScanRecord,
} from '../types/scanner';
import {
  DENOMINATION_MAP,
  IQD_REFERENCE_DATABASE,
  getEditionDisplayName,
} from '../data/iqdReference';

interface HistoryBundleViewProps {
  history: ScanRecord[];
  bundleEntries: BundleSerialEntry[];
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
  onAddBundleSerial: (serial: string, denom: DenominationChoice) => BundleSerialEntry | null;
  onRemoveBundleEntry: (id: string) => void;
  onClearBundle: () => void;
}

export function HistoryBundleView({
  history,
  bundleEntries,
  onDeleteHistoryItem,
  onClearHistory,
  onAddBundleSerial,
  onRemoveBundleEntry,
  onClearBundle,
}: HistoryBundleViewProps) {
  const [subTab, setSubTab] = useState<'history' | 'bundle'>('history');
  const [serialInput, setSerialInput] = useState('');
  const [bundleDenom, setBundleDenom] = useState<DenominationChoice>('50000');
  const [alertEntry, setAlertEntry] = useState<BundleSerialEntry | null>(null);
  const [copyMsg, setCopyMsg] = useState('');

  const duplicateCount = bundleEntries.filter((e) => e.isDuplicate).length;

  const handleAddSerial = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = serialInput.trim();
    if (cleaned.length < 3) return;
    const added = onAddBundleSerial(cleaned, bundleDenom);
    if (added) {
      setAlertEntry(added);
      setSerialInput('');
    }
  };

  const handleCopyRecord = async (record: ScanRecord) => {
    const denomLabel =
      record.detectedDenomination !== 'unknown'
        ? DENOMINATION_MAP[record.detectedDenomination].titleAr
        : 'غير محددة';
    const text = [
      `نتيجة فحص: ${record.verdictLabel} (${record.scorePercent}%)`,
      `الفئة: ${denomLabel} · الإصدار: ${getEditionDisplayName(record.editionAssumed)}`,
      record.serialNumber ? `الرقم التسلسلي: ${record.serialNumber}` : null,
      `التاريخ: ${new Date(record.timestamp).toLocaleString('ar-IQ')}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopyMsg('تم نسخ ملخص الفحص.');
    } catch {
      setCopyMsg('تعذر النسخ التلقائي.');
    }
    window.setTimeout(() => setCopyMsg(''), 2500);
  };

  const handleCopyBundle = async () => {
    const lines = [
      `تقرير فحص ربطة — إجمالي الأرقام: ${bundleEntries.length} (المكررة: ${duplicateCount})`,
      ...bundleEntries.map(
        (item, idx) =>
          `${idx + 1}. ${item.serial} [${item.denomination === 'auto' ? 'غير محدد' : item.denomination}]${
            item.isDuplicate ? ' — تحذير: مكرر!' : ''
          }`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopyMsg('تم نسخ قائمة فحص الربطة.');
    } catch {
      setCopyMsg('تعذر النسخ التلقائي.');
    }
    window.setTimeout(() => setCopyMsg(''), 2500);
  };

  const verdictBadge = (record: ScanRecord) => {
    if (record.verdict === 'good_match') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#15803D]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {record.verdictLabel}
        </span>
      );
    }
    if (record.verdict === 'needs_review') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B45309]">
          <AlertTriangle className="h-3.5 w-3.5" />
          {record.verdictLabel}
        </span>
      );
    }
    if (record.verdict === 'critical') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#7F1D1D]">
          <ShieldAlert className="h-3.5 w-3.5" />
          {record.verdictLabel}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626]">
        <OctagonAlert className="h-3.5 w-3.5" />
        {record.verdictLabel}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-[#111111]">سجل الفحص وفحص الربطة</h2>
          <p className="text-sm text-[#52524E]">
            البيانات محفوظة محلياً على جهازك فقط لمراقبة تكرار الأرقام التسلسلية.
          </p>
        </div>

        {/* Segmented Control */}
        <div className="inline-flex rounded-xl bg-[#EAE9E4] p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              subTab === 'history'
                ? 'bg-white text-[#111111] shadow-sm'
                : 'text-[#52524E] hover:text-[#111111]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            سجل الفحوصات ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bundle')}
            className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              subTab === 'bundle'
                ? 'bg-white text-[#111111] shadow-sm'
                : 'text-[#52524E] hover:text-[#111111]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            فحص ربطة ({bundleEntries.length})
          </button>
        </div>
      </div>

      {copyMsg && (
        <div className="rounded-xl bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white">
          {copyMsg}
        </div>
      )}

      {subTab === 'history' ? (
        <div className="space-y-4">
          {history.length === 0 ? (
            <div className="rounded-2xl border border-[#E3E2DD] bg-white p-10 text-center space-y-2">
              <History className="mx-auto h-8 w-8 text-[#52524E]" />
              <p className="text-base font-bold text-[#111111]">لا توجد فحوصات محفوظة بعد</p>
              <p className="text-sm text-[#52524E]">
                عند إتمام أي فحص من تبويب "الفحص"، اضغط على "حفظ النتيجة في السجل المحلي" لتظهر هنا.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DC2626]/30 bg-white px-3.5 text-xs font-bold text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  مسح السجل بالكامل
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {history.map((record) => {
                  const denomLabel =
                    record.detectedDenomination !== 'unknown'
                      ? DENOMINATION_MAP[record.detectedDenomination].titleAr
                      : 'غير محددة';
                  return (
                    <div
                      key={record.id}
                      className={`rounded-2xl border bg-white p-4 flex gap-3.5 ${
                        record.verdict === 'critical'
                          ? 'border-[#7F1D1D]/50'
                          : 'border-[#E3E2DD]'
                      }`}
                    >
                      {record.thumbnailUrl ? (
                        <img
                          src={record.thumbnailUrl}
                          alt={`لقطة فحص ${denomLabel}`}
                          className="h-20 w-28 shrink-0 rounded-xl object-cover border border-[#E3E2DD] bg-black"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="h-20 w-28 shrink-0 rounded-xl bg-[#F3F2EE] flex items-center justify-center text-xs font-bold text-[#52524E]">
                          {denomLabel}
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">{verdictBadge(record)}</div>
                          <span className="text-base font-extrabold text-[#111111] tabular-nums shrink-0">
                            {record.scorePercent}%
                          </span>
                        </div>

                        <p className="text-xs text-[#52524E]">
                          {denomLabel}
                          <span className="mx-1.5">·</span>
                          {getEditionDisplayName(record.editionAssumed)}
                          <span className="mx-1.5">·</span>
                          {record.mode === 'advanced' ? 'فحص 4 خطوات' : 'فحص سريع'}
                        </p>

                        {record.serialNumber && (
                          <p
                            className={`text-xs font-mono font-bold ${
                              record.isDuplicateSerial ? 'text-[#7F1D1D]' : 'text-[#111111]'
                            }`}
                            dir="ltr"
                          >
                            {record.serialNumber}
                            {record.isDuplicateSerial ? ' (مكرر!)' : ''}
                          </p>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-[#52524E] tabular-nums">
                            {new Date(record.timestamp).toLocaleString('ar-IQ', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopyRecord(record)}
                              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#52524E] hover:bg-[#F3F2EE] hover:text-[#111111] cursor-pointer"
                              aria-label="نسخ الملخص"
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteHistoryItem(record.id)}
                              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#52524E] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                              aria-label="حذف السجل"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      ) : (
        /* Bundle Serial Checker */
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#E3E2DD] bg-white p-4 sm:p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#111111]">فحص ربطة ومراقبة تكرار الأرقام التسلسلية</h3>
              <p className="text-xs text-[#52524E] leading-relaxed">
                أدخل الأرقام التسلسلية للورقات المتتالية داخل الربطة. سيقارن التطبيق كل رقم مع جميع الأوراق السابقة في الربطة وفي سجل الفحص فوراً.
              </p>
            </div>

            <form onSubmit={handleAddSerial} className="grid grid-cols-1 gap-2.5 sm:grid-cols-[160px_1fr_auto]">
              <select
                value={bundleDenom}
                onChange={(e) => setBundleDenom(e.target.value as DenominationChoice)}
                aria-label="الفئة"
                className="min-h-[48px] rounded-xl border border-[#E3E2DD] bg-[#F8F8F6] px-3 text-sm font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
              >
                {IQD_REFERENCE_DATABASE.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.titleAr}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={serialInput}
                onChange={(e) => setSerialInput(e.target.value)}
                placeholder="أدخل الرقم التسلسلي (عربي أو إنجليزي)"
                dir="ltr"
                className="min-h-[48px] rounded-xl border border-[#E3E2DD] bg-[#F8F8F6] px-4 text-sm font-mono text-[#111111] focus:border-[#111111] focus:outline-none focus:ring-2 focus:ring-[#F5C400]/50"
              />

              <button
                type="submit"
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#111111] px-5 text-sm font-bold text-white transition hover:bg-[#2a2a2a] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4 text-[#F5C400]" />
                إضافة وفحص
              </button>
            </form>

            {alertEntry && (
              <div
                className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-bold ${
                  alertEntry.isDuplicate
                    ? 'bg-[#7F1D1D] text-white'
                    : 'bg-[#F0FDF4] text-[#15803D] border border-[#15803D]/30'
                }`}
              >
                {alertEntry.isDuplicate ? (
                  <ShieldAlert className="h-5 w-5 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                )}
                <span>
                  {alertEntry.isDuplicate
                    ? `احتمال تزوير جماعي: الرقم (${alertEntry.serial}) مكرر في الربطة أو في سجل الفحوصات السابقة!`
                    : `الرقم (${alertEntry.serial}) سليم من التكرار حتى الآن.`}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="text-[#52524E]">
              إجمالي الأرقام: <strong className="text-[#111111] tabular-nums">{bundleEntries.length}</strong>
              <span className="mx-2">·</span>
              الأرقام المكررة:{' '}
              <strong className={`tabular-nums ${duplicateCount > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'}`}>
                {duplicateCount}
              </strong>
            </div>

            {bundleEntries.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyBundle}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E3E2DD] bg-white px-3 text-xs font-bold text-[#111111] hover:bg-[#F3F2EE] cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  نسخ التقرير
                </button>
                <button
                  type="button"
                  onClick={onClearBundle}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DC2626]/30 bg-white px-3 text-xs font-bold text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  تفريغ الربطة
                </button>
              </div>
            )}
          </div>

          {bundleEntries.length > 0 ? (
            <div className="divide-y divide-[#E3E2DD] rounded-2xl border border-[#E3E2DD] bg-white overflow-hidden">
              {bundleEntries.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 ${
                    entry.isDuplicate ? 'bg-[#FEF2F2]' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-bold text-[#52524E] tabular-nums w-6">
                      {bundleEntries.length - idx}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`font-mono text-sm font-bold truncate ${
                          entry.isDuplicate ? 'text-[#7F1D1D]' : 'text-[#111111]'
                        }`}
                        dir="ltr"
                      >
                        {entry.serial}
                      </p>
                      <p className="text-xs text-[#52524E]">
                        {entry.denomination === 'auto'
                          ? 'فئة غير محددة'
                          : DENOMINATION_MAP[entry.denomination].titleAr}
                        {entry.isDuplicate && (
                          <span className="mr-2 font-bold text-[#DC2626]">
                            · رقم مكرر!
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveBundleEntry(entry.id)}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#52524E] hover:bg-white hover:text-[#DC2626] cursor-pointer"
                    aria-label="حذف الرقم"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E3E2DD] bg-white p-8 text-center text-sm text-[#52524E]">
              لم تُضف أي أرقام تسلسلية للربطة بعد.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
