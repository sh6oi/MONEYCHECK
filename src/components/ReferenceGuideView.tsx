import { useState } from 'react';
import { AlertTriangle, ShieldAlert, Info } from 'lucide-react';
import {
  CRITICAL_RULES,
  IQD_REFERENCE_DATABASE,
  DenominationSpec,
} from '../data/iqdReference';
import { BanknoteDiagram } from './BanknoteDiagram';
import { DenominationValue } from '../types/scanner';

type FilterMode = 'all' | 'small' | 'large' | 'spark' | 'window';

function DenominationCard({ spec }: { spec: DenominationSpec }) {
  const [editionIndex, setEditionIndex] = useState(0);
  const edition = spec.editions[editionIndex] ?? spec.editions[0];

  return (
    <article className="rounded-2xl border border-[#E3E2DD] bg-white p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-xl font-extrabold text-[#111111]">{spec.titleAr}</h3>
          <p className="text-xs text-[#52524E] tabular-nums">
            {spec.dimensionsMm.label}
            <span className="mx-1.5">·</span>
            نسبة {spec.aspectRatio.toFixed(2)}:1
          </p>
        </div>

        {spec.editions.length > 1 && (
          <div className="inline-flex rounded-lg bg-[#EAE9E4] p-0.5">
            {spec.editions.map((ed, idx) => (
              <button
                key={ed.key}
                type="button"
                onClick={() => setEditionIndex(idx)}
                className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                  idx === editionIndex
                    ? 'bg-white text-[#111111] shadow-sm'
                    : 'text-[#52524E] hover:text-[#111111]'
                }`}
              >
                {ed.key === '2003_old' ? 'إصدار 2003' : ed.key === 'newer' ? 'إصدار 2018+' : 'محسّن 2013+'}
              </button>
            ))}
          </div>
        )}
      </div>

      {spec.specialSizeWarning && (
        <div className="flex items-start gap-2 rounded-xl border border-[#D4A700]/50 bg-[#FEFCE8] px-3 py-2 text-xs font-medium text-[#111111]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#B45309] mt-0.5" />
          <span>{spec.specialSizeWarning}</span>
        </div>
      )}

      <BanknoteDiagram spec={spec} edition={edition} showLabels={false} />

      <dl className="divide-y divide-[#E3E2DD] text-xs">
        <div className="py-2 flex justify-between gap-3">
          <dt className="text-[#52524E] shrink-0">الوجه الأمامي</dt>
          <dd className="font-bold text-[#111111] text-left">{edition.frontMotif}</dd>
        </div>
        <div className="py-2 flex justify-between gap-3">
          <dt className="text-[#52524E] shrink-0">الوجه الخلفي</dt>
          <dd className="font-bold text-[#111111] text-left">{edition.backMotif}</dd>
        </div>
        <div className="py-2 flex justify-between gap-3">
          <dt className="text-[#52524E] shrink-0">العلامة الملمسية</dt>
          <dd className="font-bold text-[#111111] text-left">{edition.tactileLabel}</dd>
        </div>
        <div className="py-2 flex justify-between gap-3">
          <dt className="text-[#52524E] shrink-0">العلامة المائية</dt>
          <dd className="font-medium text-[#111111] text-left">{spec.watermark}</dd>
        </div>
        <div className="py-2 flex justify-between gap-3">
          <dt className="text-[#52524E] shrink-0">خيط الأمان</dt>
          <dd className="font-medium text-[#111111] text-left">
            {edition.hasRollingStar && edition.rollingStarTransition
              ? `RollingStar: ${edition.rollingStarTransition}`
              : spec.securityThread}
          </dd>
        </div>
        {edition.hasSpark && (
          <div className="py-2 flex justify-between gap-3">
            <dt className="text-[#52524E] shrink-0">الحبر المتغير SPARK</dt>
            <dd className="font-bold text-[#15803D] text-left">{edition.sparkTransition}</dd>
          </div>
        )}
        {edition.hasClearWindow && (
          <div className="py-2 flex justify-between gap-3">
            <dt className="text-[#52524E] shrink-0">النافذة الشفافة</dt>
            <dd className="font-medium text-[#111111] text-left">{edition.clearWindowMotif}</dd>
          </div>
        )}
        {edition.hasSeeThroughRegister && (
          <div className="py-2 flex justify-between gap-3">
            <dt className="text-[#52524E] shrink-0">العلامة المتطابقة</dt>
            <dd className="font-medium text-[#111111] text-left">{edition.seeThroughMotif}</dd>
          </div>
        )}
        <div className="py-2 flex justify-between gap-3">
          <dt className="text-[#52524E] shrink-0">التوقيع</dt>
          <dd className="font-medium text-[#52524E] text-left">{edition.governorSignatureNote}</dd>
        </div>
      </dl>
    </article>
  );
}

interface ReferenceGuideViewProps {
  onSelectForScan: (denom: DenominationValue) => void;
}

export function ReferenceGuideView({ onSelectForScan }: ReferenceGuideViewProps) {
  const [filter, setFilter] = useState<FilterMode>('all');

  const filtered = IQD_REFERENCE_DATABASE.filter((item) => {
    if (filter === 'small') return item.sizeCategory === 'small';
    if (filter === 'large') return item.sizeCategory === 'large';
    if (filter === 'spark') return item.hasSparkAny;
    if (filter === 'window') return item.hasClearWindowAny;
    return true;
  });

  const filters: Array<{ key: FilterMode; label: string }> = [
    { key: 'all', label: 'الكل (7)' },
    { key: 'small', label: 'فئات صغيرة (250–1,000)' },
    { key: 'large', label: 'فئات كبيرة (5,000–50,000)' },
    { key: 'spark', label: 'بها حبر SPARK' },
    { key: 'window', label: 'بها نافذة شفافة' },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-extrabold text-[#111111]">دليل الفئات — اعرف نقودك</h2>
        <p className="text-sm text-[#52524E]">
          مرجع بصري تفاعلي بمقاييس نسبية حقيقية لكل فئة وإصدارات الدينار العراقي المتداولة قانونياً.
        </p>
      </div>

      {/* Critical rules strip */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {CRITICAL_RULES.map((rule) => (
          <div
            key={rule.id}
            className={`rounded-2xl border p-4 flex items-start gap-3 ${
              rule.tone === 'danger'
                ? 'border-[#DC2626]/40 bg-[#FEF2F2]'
                : rule.tone === 'warning'
                  ? 'border-[#D4A700]/45 bg-[#FEFCE8]'
                  : 'border-[#E3E2DD] bg-white'
            }`}
          >
            {rule.tone === 'danger' ? (
              <ShieldAlert className="h-5 w-5 shrink-0 text-[#991B1B] mt-0.5" />
            ) : rule.tone === 'warning' ? (
              <AlertTriangle className="h-5 w-5 shrink-0 text-[#B45309] mt-0.5" />
            ) : (
              <Info className="h-5 w-5 shrink-0 text-[#111111] mt-0.5" />
            )}
            <div className="space-y-1">
              <h3
                className={`text-sm font-bold ${
                  rule.tone === 'danger' ? 'text-[#7F1D1D]' : 'text-[#111111]'
                }`}
              >
                {rule.title}
              </h3>
              <p className="text-xs leading-relaxed text-[#3F3F3B]">{rule.body}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#EAE9E4] p-1 w-fit max-w-full">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              filter === f.key
                ? 'bg-[#111111] text-[#F5C400]'
                : 'text-[#52524E] hover:text-[#111111]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filtered.map((spec) => (
          <div key={spec.value} className="space-y-2">
            <DenominationCard spec={spec} />
            <button
              type="button"
              onClick={() => onSelectForScan(spec.value)}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#111111]/15 bg-[#F8F8F6] text-xs font-bold text-[#111111] transition hover:bg-[#F5C400] hover:border-[#F5C400] cursor-pointer"
            >
              ابدأ فحص فئة {spec.titleAr} بإطار مقاسها الحقيقي
            </button>
          </div>
        ))}
      </div>

      {/* Quick Size Comparison Table */}
      <div className="space-y-3">
        <h3 className="text-lg font-extrabold text-[#111111]">مقارنة سريعة للأبعاد والعلامات الأمنية</h3>
        <div className="overflow-x-auto rounded-2xl border border-[#E3E2DD] bg-white">
          <table className="w-full text-right text-xs">
            <thead className="border-b border-[#E3E2DD] bg-[#F8F8F6] text-[#52524E]">
              <tr>
                <th className="px-4 py-3 font-bold whitespace-nowrap">الفئة</th>
                <th className="px-4 py-3 font-bold whitespace-nowrap">الأبعاد (ملم)</th>
                <th className="px-4 py-3 font-bold whitespace-nowrap">العلامة الملمسية (2013+)</th>
                <th className="px-4 py-3 font-bold whitespace-nowrap">حبر SPARK</th>
                <th className="px-4 py-3 font-bold whitespace-nowrap">النافذة الشفافة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E2DD]">
              {IQD_REFERENCE_DATABASE.map((d) => {
                const latest = d.editions[0];
                return (
                  <tr
                    key={d.value}
                    className={d.value === '50000' ? 'bg-[#FEFCE8]/50' : ''}
                  >
                    <td className="px-4 py-3 font-bold text-[#111111] whitespace-nowrap">
                      {d.titleAr}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#111111] whitespace-nowrap">
                      {d.dimensionsMm.label}
                    </td>
                    <td className="px-4 py-3 text-[#3F3F3B]">
                      {latest.hasTactileMarks
                        ? `${latest.tactileCount} ${latest.tactileShape === 'circle' ? 'دوائر' : 'أشرطة'} بارزة`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-[#3F3F3B] whitespace-nowrap">
                      {latest.hasSpark ? latest.sparkTransition : 'لا يوجد'}
                    </td>
                    <td className="px-4 py-3 text-[#3F3F3B] whitespace-nowrap">
                      {latest.hasClearWindow ? latest.clearWindowMotif : 'لا يوجد'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
