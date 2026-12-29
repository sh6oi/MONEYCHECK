import { Check, X, Minus } from 'lucide-react';
import { DenominationValue, EditionKey, ManualChecklist } from '../types/scanner';
import { getActiveEdition } from '../data/iqdReference';

interface ChecklistPanelProps {
  checklist: ManualChecklist;
  onChange: (next: ManualChecklist) => void;
  denomination: DenominationValue | 'unknown';
  edition: EditionKey;
}

interface ChecklistRowConfig {
  key: keyof ManualChecklist;
  title: string;
  hint: string;
  optional?: boolean;
}

export function ChecklistPanel({ checklist, onChange, denomination, edition }: ChecklistPanelProps) {
  const activeEdition = getActiveEdition(denomination, edition);
  const tactileHint =
    edition === '2003_old'
      ? 'إصدار 2003 قد لا يحتوي أشرطة/دوائر بارزة للمكفوفين؛ تحقق فقط من بروز عبارة "البنك المركزي العراقي".'
      : activeEdition
        ? `المواصفة المرجعية لهذه الفئة: ${activeEdition.tactileLabel}.`
        : 'مرّر إصبعك على عبارة "البنك المركزي العراقي" وعلى الأشرطة أو الدوائر البارزة في الحافة اليسرى.';

  const rows: ChecklistRowConfig[] = [
    {
      key: 'paperFeel',
      title: 'الورق خشن ومقرمش ومتماسك (ليس أملس كـ A4)',
      hint: 'الورق القطني الأصلي يصدر خشخشة مميزة ويقاوم التمزق السهل.',
    },
    {
      key: 'tactileMarks',
      title: 'بروز واضح لعبارة "البنك المركزي العراقي" والعلامات اللمسية',
      hint: tactileHint,
    },
    {
      key: 'serialMatch',
      title: 'رقم تسلسلي متطابق في الموضعين وخالٍ من التسييل',
      hint: 'قارن الحروف والأرقام في الزاويتين وتأكد من حدّة الحواف.',
    },
    {
      key: 'noFourHoles',
      title: 'خالية من أي آثار ثقوب أربعة مرممة أو لصق',
      hint: 'افحص الأركان والوسط أمام الضوء؛ الأوراق المبطلة المسروقة تُرمَّم بأربع دوائر لاصقة.',
    },
    {
      key: 'uvCheck',
      title: 'مصباح UV 365nm: لم تتوهج الورقة كاملة وتوهجت الألياف فقط',
      hint: 'اختياري عند توفر مصباح أشعة فوق بنفسجية بطول موجي 365 نانومتر.',
      optional: true,
    },
  ];

  const setField = (key: keyof ManualChecklist, value: boolean | null) => {
    onChange({
      ...checklist,
      [key]: checklist[key] === value ? null : value,
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-bold text-[#111111]">قائمة التحقق اليدوية السريعة</h3>
        <span className="text-xs text-[#52524E]">
          اضغط لتحديث درجة التطابق فوراً
        </span>
      </div>

      <div className="divide-y divide-[#E3E2DD] rounded-2xl border border-[#E3E2DD] bg-white overflow-hidden">
        {rows.map((row) => {
          const val = checklist[row.key];
          return (
            <div key={row.key} className="p-4 space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#111111] leading-snug">
                  {row.title}
                  {row.optional && (
                    <span className="mr-2 text-xs font-normal text-[#52524E]">(اختياري)</span>
                  )}
                </p>
                <p className="text-xs text-[#52524E] leading-relaxed">{row.hint}</p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setField(row.key, true)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    val === true
                      ? 'border-[#15803D] bg-[#15803D] text-white'
                      : 'border-[#E3E2DD] bg-[#F8F8F6] text-[#111111] hover:border-[#15803D]/50'
                  }`}
                >
                  <Check className="h-4 w-4" />
                  نعم
                </button>

                <button
                  type="button"
                  onClick={() => setField(row.key, false)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    val === false
                      ? 'border-[#DC2626] bg-[#DC2626] text-white'
                      : 'border-[#E3E2DD] bg-[#F8F8F6] text-[#111111] hover:border-[#DC2626]/50'
                  }`}
                >
                  <X className="h-4 w-4" />
                  لا / خلل
                </button>

                <button
                  type="button"
                  onClick={() => setField(row.key, null)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                    val === null
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#E3E2DD] bg-white text-[#52524E] hover:text-[#111111]'
                  }`}
                >
                  <Minus className="h-3.5 w-3.5" />
                  غير مفحوص
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
