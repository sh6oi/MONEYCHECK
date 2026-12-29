import {
  AiAnalysisResult,
  DenominationChoice,
  DenominationValue,
  EditionKey,
  FinalAssessment,
  LocalAnalysisResult,
  ManualChecklist,
  ScanMode,
  ScoreBreakdownItem,
} from '../types/scanner';
import { DENOMINATION_MAP, getActiveEdition } from '../data/iqdReference';

function statusToRatio(status: ScoreBreakdownItem['status']): number | null {
  switch (status) {
    case 'pass':
      return 1;
    case 'warning':
      return 0.5;
    case 'fail':
      return 0;
    case 'not_visible':
    default:
      return null;
  }
}

export function computeFinalAssessment(params: {
  mode: ScanMode;
  selectedDenomination: DenominationChoice;
  local: LocalAnalysisResult;
  ai: AiAnalysisResult | null;
  checklist: ManualChecklist;
  isDuplicateSerial: boolean;
  serialNumber: string;
}): FinalAssessment {
  const { mode, selectedDenomination, local, ai, checklist, isDuplicateSerial, serialNumber } = params;

  const denominationAssumed: DenominationValue | 'unknown' =
    selectedDenomination !== 'auto'
      ? selectedDenomination
      : ai && ai.detectedDenomination !== 'unknown'
        ? ai.detectedDenomination
        : 'unknown';

  const editionAssumed: EditionKey = ai?.detectedEdition ?? 'unknown';
  const isOld2003 = editionAssumed === '2003_old';
  const denomSpec = denominationAssumed !== 'unknown' ? DENOMINATION_MAP[denominationAssumed] : null;
  const activeEdition = getActiveEdition(denominationAssumed, editionAssumed);
  const expectsSpark = Boolean(activeEdition?.hasSpark && !isOld2003);

  const breakdown: ScoreBreakdownItem[] = [];
  const missingItems: string[] = [];
  const failedItems: string[] = [];
  const warnings: string[] = [];

  // 1. Front image quality
  const frontQuality = local.qualityByRole.front;
  if (frontQuality) {
    const qStatus =
      frontQuality.status === 'good' ? 'pass' : frontQuality.status === 'warning' ? 'warning' : 'fail';
    breakdown.push({
      key: 'front_quality',
      label: 'جودة ووضوح صورة الوجه الأمامي',
      status: qStatus,
      weight: 10,
      contribution: 0,
      source: 'local',
      reason: frontQuality.issues.length > 0 ? frontQuality.issues.join(' · ') : `حدة مقبولة (${frontQuality.sharpness}) وسطوع متوازن (${frontQuality.brightness}).`,
    });
    if (qStatus === 'fail') failedItems.push('صورة الوجه الأمامي ضبابية أو سيئة الإضاءة');
  }

  // 2. Aspect ratio
  breakdown.push({
    key: 'aspect_ratio',
    label: 'نسبة أبعاد الورقة (الطول إلى العرض)',
    status: local.aspectRatio.status,
    weight: 12,
    contribution: 0,
    source: 'local',
    reason: local.aspectRatio.reason,
  });
  if (local.aspectRatio.status === 'warning') {
    warnings.push('نسبة الأبعاد تحتاج مقارنة يدوية (تأكد من تصوير الورقة مسطحة بدون ميلان).');
  } else if (local.aspectRatio.status === 'not_visible') {
    missingItems.push('قياس حواف الورقة آلياً غير حاسم');
  }

  // 3. Color uniformity
  breakdown.push({
    key: 'color_uniformity',
    label: 'تناسق وتوازن الألوان',
    status: local.colorUniformity.status,
    weight: 8,
    contribution: 0,
    source: 'local',
    reason: local.colorUniformity.reason,
  });

  // 4. Local four-holes check
  breakdown.push({
    key: 'four_holes_local',
    label: 'فحص أولي لبقع "الثقوب الأربعة"',
    status: local.fourHoles.status,
    weight: 12,
    contribution: 0,
    source: 'local',
    reason: local.fourHoles.reason,
  });
  if (local.fourHoles.status === 'warning') {
    warnings.push('رُصد تباين دائري داكن؛ راجع الورقة أمام مصدر ضوء للتأكد من عدم وجود ثقوب مرممة.');
  }

  // 5. Backlight check
  if (local.backlightVisibility) {
    breakdown.push({
      key: 'backlight_local',
      label: 'نفاذ الضوء الخلفي (Backlight)',
      status: local.backlightVisibility.status,
      weight: 10,
      contribution: 0,
      source: 'local',
      reason: local.backlightVisibility.reason,
    });
  } else if (mode === 'advanced') {
    missingItems.push('صورة الإضاءة الخلفية لفحص العلامة المائية وخيط الأمان');
  } else {
    missingItems.push('فحص الإضاءة الخلفية (متاح في وضع الفحص المتقدم)');
  }

  // 6. Tilt Delta (HSV)
  if (local.tiltDelta) {
    const tiltStatus =
      !expectsSpark && local.tiltDelta.status === 'warning' ? 'not_visible' : local.tiltDelta.status;
    breakdown.push({
      key: 'tilt_delta',
      label: 'اختبار الإمالة وتغيّر اللون (HSV Delta)',
      status: tiltStatus,
      weight: expectsSpark ? 14 : 6,
      contribution: 0,
      source: 'local',
      reason:
        isOld2003
          ? 'الإصدار القديم (2003) لا يتضمن حبر SPARK أو خيط RollingStar متغير اللون؛ لذلك لا يُخصم من التقييم.'
          : denomSpec && !denomSpec.hasSparkAny
            ? `فئة ${denomSpec.titleAr} لا تتضمن حبر SPARK متغير اللون.`
            : local.tiltDelta.reason,
    });
  } else if (expectsSpark) {
    missingItems.push('اختبار الإمالة للتحقق من حبر SPARK وخيط RollingStar');
  }

  // 7. Visual AI Checks (if available)
  if (ai) {
    const aiOpticalStatus =
      ai.trimmingAndPrintQuality === 'fail'
        ? 'fail'
        : ai.trimmingAndPrintQuality === 'warning'
          ? 'warning'
          : ai.trimmingAndPrintQuality === 'pass'
            ? 'pass'
            : 'not_visible';

    breakdown.push({
      key: 'ai_print',
      label: 'تحليل بصري متقدم للطباعة والزخارف والقصّ',
      status: aiOpticalStatus,
      weight: 16,
      contribution: 0,
      source: 'ai',
      reason: ai.summaryAr,
    });

    if (ai.serialMatchStatus !== 'not_visible') {
      breakdown.push({
        key: 'ai_serial',
        label: 'تطابق الرقمين التسلسليين داخل الورقة (تحليل بصري)',
        status: ai.serialMatchStatus,
        weight: 14,
        contribution: 0,
        source: 'ai',
        reason:
          ai.serialFrontReadings.length > 0
            ? `الأرقام المقروءة: ${ai.serialFrontReadings.join(' / ')}`
            : ai.serialMatchStatus === 'pass'
              ? 'الرقمان التسلسليان الظاهران متطابقان.'
              : 'مؤشر عدم تطابق أو تشوش في الأرقام التسلسلية.',
      });
      if (ai.serialMatchStatus === 'fail') {
        failedItems.push('عدم تطابق الرقم التسلسلي في موضعي الورقة');
      }
    }

    if (ai.fourHolesSuspicion === 'high') {
      failedItems.push('اشتباه بصري مرتفع بآثار ثقوب أربعة مرممة');
    } else if (ai.fourHolesSuspicion === 'possible') {
      warnings.push('اشتباه أولي بآثار ترقيع أو بقع دائرية — دقق الورقة أمام ضوء قوي.');
    }

    // Add key specific failed/warning AI checks into failedItems
    for (const chk of ai.checks) {
      if (chk.category === 'non_optical') continue;
      if (chk.status === 'fail') {
        failedItems.push(`${chk.label}: ${chk.reason}`);
      }
    }
  } else {
    missingItems.push('تحليل بصري إضافي عبر الذكاء الاصطناعي (اختياري)');
  }

  // 8. Manual tactile checklist (crucial for honest real-world inspection)
  const addManual = (
    key: string,
    label: string,
    value: boolean | null,
    weight: number,
    passReason: string,
    failReason: string,
    isRequiredNote?: string
  ) => {
    if (value === null) {
      if (isRequiredNote) missingItems.push(isRequiredNote);
      return;
    }
    breakdown.push({
      key,
      label,
      status: value ? 'pass' : 'fail',
      weight,
      contribution: 0,
      source: 'manual',
      reason: value ? passReason : failReason,
    });
    if (!value) failedItems.push(failReason);
  };

  addManual(
    'manual_paper',
    'ملمس الورق القطني الخشن والمقرمش',
    checklist.paperFeel,
    14,
    'تم التأكيد يدوياً بأن الورقة خشنة ومتماسكة وليست ملساء كـ A4.',
    'ملمس الورق أملس أو لين بشكل غير طبيعي.',
    'تأكيد ملمس الورق باليد'
  );

  const tactileRequirement =
    isOld2003
      ? 'تحقق من بروز نص "البنك المركزي العراقي" (إصدار 2003 قد لا يحمل أشرطة/دوائر بارزة).'
      : activeEdition?.tactileLabel
        ? `تم تأكيد البروز والعدد (${activeEdition.tactileLabel}).`
        : 'تم تأكيد البروز اللمسي لعبارة البنك المركزي العراقي والعلامات البارزة.';

  addManual(
    'manual_tactile',
    'الطباعة البارزة والأشرطة/الدوائر اللمسية',
    checklist.tactileMarks,
    14,
    tactileRequirement,
    'غياب البروز اللمسي في "البنك المركزي العراقي" أو خطأ في عدد الأشرطة/الدوائر.',
    'فحص البروز اللمسي على الحافة اليسرى'
  );

  addManual(
    'manual_serial',
    'مطابقة الرقم التسلسلي يدوياً وخلوه من التسييل',
    checklist.serialMatch,
    12,
    'الرقمان التسلسليان متطابقان وواضحان بدون تسييل حبر.',
    'عدم تطابق الرقم التسلسلي أو وجود تسييل بالحبر.',
    'مطابقة الرقم التسلسلي في الموضعين يدوياً'
  );

  addManual(
    'manual_four_holes',
    'خلو الورقة من آثار الثقوب الأربعة المرممة',
    checklist.noFourHoles,
    16,
    'تم التحقق يدوياً من خلو الورقة من أي ترقيع دائري أو لصق.',
    'اشتباه بوجود آثار ثقوب أربعة مرممة أو لصق غير طبيعي.',
    'فحص خلو الورقة من آثار الثقوب الأربعة المرممة'
  );

  addManual(
    'manual_uv',
    'فحص مصباح الأشعة فوق البنفسجية (UV 365nm)',
    checklist.uvCheck,
    10,
    'لم تتوهج الورقة بالكامل، وتوهجت فقط الألياف والأرقام المخصصة.',
    'توهج كامل أو غياب الألياف الأمنية تحت مصباح UV 365nm.'
  );

  // 9. Duplicate Serial Check (Critical override!)
  if (serialNumber.trim().length > 0) {
    breakdown.push({
      key: 'serial_duplicate_check',
      label: 'فحص تكرار الرقم التسلسلي في السجل',
      status: isDuplicateSerial ? 'fail' : 'pass',
      weight: 12,
      contribution: 0,
      source: 'serial',
      reason: isDuplicateSerial
        ? 'تنبيه حرج: هذا الرقم التسلسلي مسجّل مسبقاً لورقة أخرى في السجل المحلي!'
        : 'الرقم التسلسلي غير مكرر في سجل الفحوصات الحالي.',
    });
    if (isDuplicateSerial) {
      failedItems.unshift('رقم تسلسلي مكرر على أكثر من ورقة (احتمال تزوير جماعي)');
    }
  }

  // Calculate weighted transparent score
  let activeWeight = 0;
  let earnedPoints = 0;
  for (const item of breakdown) {
    const ratio = statusToRatio(item.status);
    if (ratio === null) {
      item.contribution = 0;
      continue;
    }
    activeWeight += item.weight;
    const pts = item.weight * ratio;
    item.contribution = Math.round(pts * 10) / 10;
    earnedPoints += pts;
  }

  let scorePercent = activeWeight > 0 ? Math.round((earnedPoints / activeWeight) * 100) : 0;

  // Special rules & warnings
  if (isOld2003) {
    warnings.push(
      'تنبيه قانوني: هذا الإصدار (2003) متداول قانونياً بالتوازي مع الإصدارات الأحدث؛ غياب SPARK أو الأشرطة البارزة لا يُعد علامة تزوير.'
    );
  }
  if (denomSpec?.specialSizeWarning) {
    warnings.push(denomSpec.specialSizeWarning);
  }

  const isCriticalFourHoles =
    checklist.noFourHoles === false || ai?.fourHolesSuspicion === 'high';
  const isCriticalDuplicate = isDuplicateSerial;

  if (isCriticalDuplicate || isCriticalFourHoles) {
    scorePercent = Math.min(scorePercent, 22);
  }

  const hasFail = failedItems.length > 0;
  const manualCoreCompleted =
    checklist.paperFeel !== null &&
    checklist.tactileMarks !== null &&
    checklist.noFourHoles !== null;

  let verdict: FinalAssessment['verdict'];
  let verdictLabel: string;
  let verdictSubtitle: string;
  let recommendation: string;

  if (isCriticalDuplicate) {
    verdict = 'critical';
    verdictLabel = 'تحذير حرج: رقم تسلسلي مكرر';
    verdictSubtitle = 'اشتباه قوي بتزوير جماعي — نفس الرقم التسلسلي سبق فحصه على ورقة أخرى.';
    recommendation = 'لا تقبل الورقة قبل مقارنتها فوراً مع الورقة السابقة ومراجعة مصرف أو جهاز فحص معتمد.';
  } else if (isCriticalFourHoles) {
    verdict = 'critical';
    verdictLabel = 'تحذير حرج: اشتباه بأوراق مثقَّبة مبطلة';
    verdictSubtitle = 'مؤشرات وجود ثقوب أربعة مرممة أو ترقيع دائري (أوراق مسروقة مبطلة تُصادر بالمصارف).';
    recommendation = 'ارفض استلام الورقة وأعد فحصها أمام إضاءة قوية وعند مصرف معتمد.';
  } else if (hasFail || scorePercent < 55) {
    verdict = 'suspect';
    verdictLabel = 'مشتبه بالتزوير — مؤشرات خلل';
    verdictSubtitle = 'ظهرت علامة أو أكثر لا تتطابق مع المواصفات المرجعية لهذه الفئة.';
    recommendation = 'راجع العناصر الفاشلة أدناه واستخدم جهاز فحص UV/MG/IR أو قارنها بورقة موثوقة من نفس الفئة والإصدار.';
  } else if (scorePercent >= 78 && (manualCoreCompleted || Boolean(ai)) && missingItems.length <= 2) {
    verdict = 'good_match';
    verdictLabel = 'تطابق بصري أولي جيد';
    verdictSubtitle = 'لم تظهر مؤشرات خلل واضحة، لكن الكاميرا وحدها لا تُغني عن الفحص اللمسي أو UV للمبالغ الكبيرة.';
    recommendation = 'إذا كان المبلغ كبيراً، تأكد من فحص الحبر المغناطيسي (MG) ومصباح UV 365nm وملمس الورق يدوياً.';
  } else {
    verdict = 'needs_review';
    verdictLabel = 'يحتاج تدقيقاً إضافياً';
    verdictSubtitle = 'البيانات البصرية أو اللمسية غير مكتملة بعد لإعطاء تقييم مطمئن.';
    recommendation = 'أكمل قائمة التحقق اليدوية أو نفّذ الفحص المتقدم (4 خطوات) لرفع دقة التقييم.';
  }

  return {
    verdict,
    verdictLabel,
    verdictSubtitle,
    scorePercent,
    isCriticalDuplicate,
    isCriticalFourHoles,
    editionAssumed,
    denominationAssumed,
    breakdown,
    missingItems,
    failedItems,
    warnings,
    recommendation,
  };
}
