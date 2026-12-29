import {
  AspectRatioReport,
  CaptureRole,
  DenominationChoice,
  FourHolesReport,
  ImageQualityReport,
  LocalAnalysisResult,
  PatchAnomaly,
  TiltDeltaReport,
} from '../types/scanner';
import { DENOMINATION_MAP } from '../data/iqdReference';

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر تحميل الصورة للتحليل المحلي.'));
    img.src = dataUrl;
  });
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function circularHueDiff(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

export function createThumbnail(dataUrl: string, maxWidth = 320): Promise<string> {
  return loadImage(dataUrl).then((img) => {
    const scale = Math.min(1, maxWidth / img.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  });
}

export function compressForAi(dataUrl: string, maxDim = 1280): Promise<{ base64: string; mimeType: string }> {
  return loadImage(dataUrl).then((img) => {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر تجهيز الصورة للإرسال.');
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const outUrl = canvas.toDataURL('image/jpeg', 0.84);
    const base64 = outUrl.replace(/^data:image\/jpeg;base64,/, '');
    return { base64, mimeType: 'image/jpeg' };
  });
}

export function analyzeCanvasQuality(canvas: HTMLCanvasElement, role: CaptureRole = 'front'): ImageQualityReport {
  const sampleW = 240;
  const sampleH = Math.max(120, Math.round((canvas.height / Math.max(1, canvas.width)) * sampleW));
  const tmp = document.createElement('canvas');
  tmp.width = sampleW;
  tmp.height = sampleH;
  const ctx = tmp.getContext('2d');
  if (!ctx) {
    return {
      width: canvas.width,
      height: canvas.height,
      sharpness: 100,
      brightness: 128,
      glareRatio: 0,
      darkRatio: 0,
      status: 'good',
      issues: [],
      guidance: 'تعذر قياس الجودة محلياً، يُنصح بمراجعة وضوح الصورة بعينك.',
    };
  }
  ctx.drawImage(canvas, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
  const total = sampleW * sampleH;
  const gray = new Float32Array(total);

  let sumLum = 0;
  let glareCount = 0;
  let darkCount = 0;

  for (let i = 0; i < total; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = lum;
    sumLum += lum;
    if (lum > 246) glareCount++;
    if (lum < 32) darkCount++;
  }

  const brightness = sumLum / total;
  const glareRatio = glareCount / total;
  const darkRatio = darkCount / total;

  // Discrete Laplacian variance on center 70% region where banknote typically sits
  const x0 = Math.floor(sampleW * 0.15);
  const x1 = Math.floor(sampleW * 0.85);
  const y0 = Math.floor(sampleH * 0.15);
  const y1 = Math.floor(sampleH * 0.85);

  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = y * sampleW + x;
      const lap =
        gray[idx - sampleW] +
        gray[idx + sampleW] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const lapMean = lapCount > 0 ? lapSum / lapCount : 0;
  const sharpness = lapCount > 0 ? Math.max(0, lapSqSum / lapCount - lapMean * lapMean) : 0;

  const issues: string[] = [];
  let rejected = false;

  const isBacklight = role === 'backlight';
  const minBlur = isBacklight ? 26 : 55;
  const warnBlur = isBacklight ? 55 : 105;

  if (sharpness < minBlur) {
    issues.push('الصورة ضبابية جداً وغير حادة');
    rejected = true;
  } else if (sharpness < warnBlur) {
    issues.push('الحدة متوسطة — قد تتأثر قراءة التفاصيل الدقيقة');
  }

  if (brightness < (isBacklight ? 35 : 55) || (!isBacklight && darkRatio > 0.65)) {
    issues.push('الإضاءة مظلمة جداً');
    rejected = true;
  } else if (brightness < 78 && !isBacklight) {
    issues.push('الإضاءة منخفضة نسبياً');
  }

  if (!isBacklight && (brightness > 228 || glareRatio > 0.24)) {
    issues.push('الورقة محروقة بالإضاءة أو بها انعكاس شديد');
    rejected = true;
  } else if (!isBacklight && glareRatio > 0.12) {
    issues.push('يوجد انعكاس ضوئي واضح على جزء من الورقة');
  }

  let guidance = 'جودة الصورة ممتازة للتحليل البصري.';
  if (issues.length > 0) {
    if (sharpness < warnBlur) {
      guidance = 'ثبّت يدك وأبعد الكاميرا قليلاً لإزالة الضبابية.';
    } else if (brightness < 78) {
      guidance = 'أضئ الورقة أكثر أو شغّل الفلاش إن كان متاحاً.';
    } else if (glareRatio > 0.12 || brightness > 228) {
      guidance = 'غيّر زاوية التصوير قليلاً لتجنب انعكاس الضوء المباشر.';
    }
  }

  return {
    width: canvas.width,
    height: canvas.height,
    sharpness: Math.round(sharpness),
    brightness: Math.round(brightness),
    glareRatio: Number(glareRatio.toFixed(3)),
    darkRatio: Number(darkRatio.toFixed(3)),
    status: rejected ? 'rejected' : issues.length > 0 ? 'warning' : 'good',
    issues,
    guidance,
  };
}

export async function analyzeImageDataUrlQuality(
  dataUrl: string,
  role: CaptureRole = 'front'
): Promise<ImageQualityReport> {
  const img = await loadImage(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذر قراءة الصورة عبر Canvas.');
  ctx.drawImage(img, 0, 0);
  return analyzeCanvasQuality(canvas, role);
}

function estimateAspectRatio(img: HTMLImageElement, selectedDenomination: DenominationChoice): AspectRatioReport {
  const w = 220;
  const h = Math.max(120, Math.round((img.height / Math.max(1, img.width)) * w));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      estimatedRatio: null,
      targetRatio: null,
      deviationPercent: null,
      detectedConfidence: 0,
      status: 'not_visible',
      reason: 'تعذر تقدير حدود الورقة برمجياً.',
    };
  }
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }

  // Sobel edge magnitudes
  const edgeRow = new Float32Array(h);
  const edgeCol = new Float32Array(w);
  let strongEdges = 0;

  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const gx =
        -gray[(y - 1) * w + (x - 1)] +
        gray[(y - 1) * w + (x + 1)] -
        2 * gray[y * w + (x - 1)] +
        2 * gray[y * w + (x + 1)] -
        gray[(y + 1) * w + (x - 1)] +
        gray[(y + 1) * w + (x + 1)];
      const gy =
        -gray[(y - 1) * w + (x - 1)] -
        2 * gray[(y - 1) * w + x] -
        gray[(y - 1) * w + (x + 1)] +
        gray[(y + 1) * w + (x - 1)] +
        2 * gray[(y + 1) * w + x] +
        gray[(y + 1) * w + (x + 1)];
      const mag = Math.hypot(gx, gy);
      if (mag > 95) {
        edgeRow[y] += 1;
        edgeCol[x] += 1;
        strongEdges++;
      }
    }
  }

  if (strongEdges < 120) {
    return {
      estimatedRatio: null,
      targetRatio: selectedDenomination === 'auto' ? null : DENOMINATION_MAP[selectedDenomination].aspectRatio,
      deviationPercent: null,
      detectedConfidence: 0.1,
      status: 'not_visible',
      reason: 'حواف الورقة غير واضحة بما يكفي مقابل الخلفية لقياس النسبة بدقة.',
    };
  }

  // Find bounding box ignoring sparse noise (require > 12% of peak projection)
  const maxRow = Math.max(...edgeRow);
  const maxCol = Math.max(...edgeCol);
  const rowThresh = Math.max(4, maxRow * 0.2);
  const colThresh = Math.max(4, maxCol * 0.2);

  let top = 0;
  while (top < h - 1 && edgeRow[top] < rowThresh) top++;
  let bottom = h - 1;
  while (bottom > top && edgeRow[bottom] < rowThresh) bottom--;
  let left = 0;
  while (left < w - 1 && edgeCol[left] < colThresh) left++;
  let right = w - 1;
  while (right > left && edgeCol[right] < colThresh) right--;

  const boxW = Math.max(1, right - left);
  const boxH = Math.max(1, bottom - top);
  const fillCoverage = (boxW * boxH) / (w * h);

  // If the note occupies almost full frame or too little, ratio confidence is low
  const rawRatio = boxW >= boxH ? boxW / boxH : boxH / boxW;
  const confidence = fillCoverage > 0.15 && fillCoverage < 0.94 ? 0.72 : 0.35;

  const targetSpec = selectedDenomination !== 'auto' ? DENOMINATION_MAP[selectedDenomination] : null;
  const targetRatio = targetSpec ? targetSpec.aspectRatio : null;

  if (!targetRatio) {
    const isPlausibleIqd = rawRatio >= 1.75 && rawRatio <= 2.65;
    return {
      estimatedRatio: Number(rawRatio.toFixed(2)),
      targetRatio: null,
      deviationPercent: null,
      detectedConfidence: confidence,
      status: isPlausibleIqd ? 'pass' : 'warning',
      reason: isPlausibleIqd
        ? `نسبة أبعاد الحواف المقدرة (${rawRatio.toFixed(2)}:1) تقع ضمن نطاق فئات الدينار العراقي (1.98 إلى 2.43 تقريباً).`
        : `نسبة الأبعاد المقدرة (${rawRatio.toFixed(2)}:1) خارج النطاق المعتاد — تأكد من تصوير الورقة مسطحة داخل الإطار.`,
    };
  }

  const deviationPercent = (Math.abs(rawRatio - targetRatio) / targetRatio) * 100;
  const tolPercent = (targetSpec?.aspectTolerance ?? 0.13) * 100;

  let status: AspectRatioReport['status'] = 'pass';
  let reason = `نسبة الأبعاد المقدرة (${rawRatio.toFixed(2)}:1) قريبة من مرجع فئة ${targetSpec?.titleAr} (${targetRatio.toFixed(2)}:1).`;

  if (confidence < 0.45) {
    status = 'not_visible';
    reason = 'التأطير قريب جداً أو مائل بحيث لا يمكن اعتماد قياس الحواف آلياً؛ تأكد من وضع الورقة كاملة داخل الإطار.';
  } else if (deviationPercent > tolPercent * 1.45) {
    status = 'warning';
    reason = `انحراف ملحوظ في نسبة الأبعاد (${rawRatio.toFixed(2)}:1 مقابل المرجع ${targetRatio.toFixed(2)}:1). قد يكون السبب زاوية تصوير مائلة أو فئة مختلفة (مثل 50,000 الأقصر من 25,000).`;
  } else if (deviationPercent > tolPercent) {
    status = 'warning';
    reason = `تفاوت طفيف (${deviationPercent.toFixed(0)}%) عن نسبة فئة ${targetSpec?.titleAr}. يُنصح بمقارنة الحجم الفعلي بيدك.`;
  }

  return {
    estimatedRatio: Number(rawRatio.toFixed(2)),
    targetRatio: Number(targetRatio.toFixed(2)),
    deviationPercent: Number(deviationPercent.toFixed(1)),
    detectedConfidence: confidence,
    status,
    reason,
  };
}

function detectFourHolesAnomalies(img: HTMLImageElement): FourHolesReport {
  // Heuristic scan of 4 corner/quadrant zones & center for localized dark/desaturated circular repair patches
  const w = 240;
  const h = Math.max(120, Math.round((img.height / Math.max(1, img.width)) * w));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { status: 'not_visible', anomalies: [], reason: 'تعذر إجراء مسح الترقيع محلياً.' };
  }
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const regions = [
    { name: 'الركن العلوي الأيمن', cx: 0.22, cy: 0.28 },
    { name: 'الركن العلوي الأيسر', cx: 0.78, cy: 0.28 },
    { name: 'الركن السفلي الأيمن', cx: 0.22, cy: 0.72 },
    { name: 'الركن السفلي الأيسر', cx: 0.78, cy: 0.72 },
    { name: 'الوسط الأيمن', cx: 0.36, cy: 0.50 },
    { name: 'الوسط الأيسر', cx: 0.64, cy: 0.50 },
  ];

  const anomalies: PatchAnomaly[] = [];

  for (const reg of regions) {
    const px = Math.floor(reg.cx * w);
    const py = Math.floor(reg.cy * h);
    const innerR = 7;
    const outerR = 18;

    let innerLum = 0;
    let innerCount = 0;
    let ringLum = 0;
    let ringCount = 0;

    for (let dy = -outerR; dy <= outerR; dy++) {
      for (let dx = -outerR; dx <= outerR; dx++) {
        const x = px + dx;
        const y = py + dy;
        if (x < 0 || x >= w || y < 0 || y >= h) continue;
        const dist = Math.hypot(dx, dy);
        const idx = (y * w + x) * 4;
        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        if (dist <= innerR) {
          innerLum += lum;
          innerCount++;
        } else if (dist >= innerR + 4 && dist <= outerR) {
          ringLum += lum;
          ringCount++;
        }
      }
    }

    if (innerCount > 0 && ringCount > 0) {
      const drop = ringLum / ringCount - innerLum / innerCount;
      // Very strong localized circular dark drop compared to immediate surrounding ring
      if (drop > 48) {
        anomalies.push({
          region: reg.name,
          xNorm: reg.cx,
          yNorm: reg.cy,
          contrastDrop: Math.round(drop),
        });
      }
    }
  }

  if (anomalies.length >= 3) {
    return {
      status: 'warning',
      anomalies,
      reason: `رصد الفحص المحلي ${anomalies.length} بقع دائرية داكنة متباينة عن محيطها. قد تكون جزءاً من تصميم الورقة أو أثراً لثقوب مرممة — يجب الفحص الدقيق بالضوء النافذ واللمس فوراً.`,
    };
  }
  if (anomalies.length > 0) {
    return {
      status: 'pass',
      anomalies,
      reason: 'لا يظهر نمط متكرر للثقوب الأربعة؛ وُجد تباين موضعي محدود في التصميم فقط. استمر بالتحقق البصري المباشر أمام الضوء.',
    };
  }
  return {
    status: 'pass',
    anomalies: [],
    reason: 'لم تُرصد بقع ترقيع دائرية شاذة في الأركان أو الوسط. تذكّر أن الأوراق المرممة بدقة قد تحتاج ضوءاً خلفياً ولمساً للتأكد.',
  };
}

function analyzeColorUniformity(img: HTMLImageElement): LocalAnalysisResult['colorUniformity'] {
  const w = 160;
  const h = Math.max(80, Math.round((img.height / Math.max(1, img.width)) * w));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      status: 'not_visible',
      saturationMean: 0,
      channelBalance: 1,
      reason: 'تعذر تحليل تناسق الألوان.',
    };
  }
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let sumSat = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;

  for (let y = Math.floor(h * 0.15); y < Math.floor(h * 0.85); y++) {
    for (let x = Math.floor(w * 0.15); x < Math.floor(w * 0.85); x++) {
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const [, s] = rgbToHsv(r, g, b);
      sumSat += s;
      sumR += r;
      sumG += g;
      sumB += b;
      count++;
    }
  }

  const satMean = count > 0 ? sumSat / count : 0;
  const avgR = sumR / Math.max(1, count);
  const avgG = sumG / Math.max(1, count);
  const avgB = sumB / Math.max(1, count);
  const maxC = Math.max(avgR, avgG, avgB);
  const minC = Math.min(avgR, avgG, avgB);
  const balance = maxC > 0 ? minC / maxC : 1;

  if (satMean < 0.04) {
    return {
      status: 'warning',
      saturationMean: Number(satMean.toFixed(3)),
      channelBalance: Number(balance.toFixed(2)),
      reason: 'تشبّع الألوان منخفض جداً (تشبه صورة بالأبيض والأسود أو باهتة). تأكد من الإضاءة الطبيعية.',
    };
  }
  if (satMean > 0.65) {
    return {
      status: 'warning',
      saturationMean: Number(satMean.toFixed(3)),
      channelBalance: Number(balance.toFixed(2)),
      reason: 'تشبّع الألوان مرتفع بشكل غير معتاد (قد يكون بسبب مرشح كاميرا أو طباعة غير قياسية).',
    };
  }
  return {
    status: 'pass',
    saturationMean: Number(satMean.toFixed(3)),
    channelBalance: Number(balance.toFixed(2)),
    reason: `تشبّع وتوازن الألوان طبيعي (${Math.round(satMean * 100)}%).`,
  };
}

function analyzeBacklight(img: HTMLImageElement): LocalAnalysisResult['backlightVisibility'] {
  const w = 160;
  const h = Math.max(80, Math.round((img.height / Math.max(1, img.width)) * w));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  let brightPixels = 0;
  let total = 0;
  let sumLum = 0;
  for (let y = Math.floor(h * 0.12); y < Math.floor(h * 0.88); y++) {
    for (let x = Math.floor(w * 0.12); x < Math.floor(w * 0.88); x++) {
      const idx = (y * w + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      sumLum += lum;
      if (lum > 155) brightPixels++;
      total++;
    }
  }
  const meanLum = sumLum / Math.max(1, total);
  const brightRatio = brightPixels / Math.max(1, total);
  const translucencyScore = Math.min(100, Math.round((meanLum / 220) * 70 + brightRatio * 30));

  if (meanLum < 70) {
    return {
      status: 'warning',
      translucencyScore,
      reason: 'الإضاءة الخلفية ضعيفة لإبراز العلامة المائية وخيط الأمان الداخلي. ارفع الورقة أمام مصدر ضوء أقوى.',
    };
  }
  return {
    status: 'pass',
    translucencyScore,
    reason: `شدة نفاذ الضوء مناسبة (${translucencyScore}%) لمراجعة رأس الحصان المائي وخيط الأمان الداخلي.`,
  };
}

export async function computeTiltDelta(dataUrl1: string, dataUrl2: string): Promise<TiltDeltaReport> {
  const [img1, img2] = await Promise.all([loadImage(dataUrl1), loadImage(dataUrl2)]);
  const w = 160;
  const h = 80;

  const readPixels = (img: HTMLImageElement) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  };

  const d1 = readPixels(img1);
  const d2 = readPixels(img2);
  if (!d1 || !d2) {
    return {
      meanHueShift: 0,
      meanSatShift: 0,
      sparkRegionShift: 0,
      threadRegionShift: 0,
      overallShift: 0,
      status: 'not_visible',
      reason: 'تعذر مقارنة صورتي الإمالة محلياً.',
    };
  }

  const measureRegion = (x0: number, y0: number, x1: number, y1: number) => {
    let hueDiffSum = 0;
    let satDiffSum = 0;
    let valDiffSum = 0;
    let count = 0;

    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = (y * w + x) * 4;
        const [h1, s1, v1] = rgbToHsv(d1[idx], d1[idx + 1], d1[idx + 2]);
        const [h2, s2, v2] = rgbToHsv(d2[idx], d2[idx + 1], d2[idx + 2]);
        if (s1 > 0.08 || s2 > 0.08) {
          hueDiffSum += circularHueDiff(h1, h2);
        }
        satDiffSum += Math.abs(s1 - s2);
        valDiffSum += Math.abs(v1 - v2);
        count++;
      }
    }

    const avgHue = count > 0 ? hueDiffSum / count : 0;
    const avgSat = count > 0 ? satDiffSum / count : 0;
    const avgVal = count > 0 ? valDiffSum / count : 0;
    const combined = Math.min(100, Math.round((avgHue / 60) * 55 + avgSat * 110 + avgVal * 40));
    return { avgHue, avgSat, combined };
  };

  const overall = measureRegion(12, 8, w - 12, h - 8);
  // Spark typical zone (left-lower / center-left on note face)
  const spark = measureRegion(Math.floor(w * 0.14), Math.floor(h * 0.42), Math.floor(w * 0.40), Math.floor(h * 0.88));
  // RollingStar thread vertical stripe region
  const thread = measureRegion(Math.floor(w * 0.36), Math.floor(h * 0.06), Math.floor(w * 0.56), Math.floor(h * 0.94));

  const maxZoneShift = Math.max(spark.combined, thread.combined);
  let status: TiltDeltaReport['status'] = 'warning';
  let reason = '';

  if (maxZoneShift >= 18) {
    status = 'pass';
    reason = `رُصد تغيّر لوني واضح بين صورتي الإمالة (منطقة SPARK: ${spark.combined}% · الخيط: ${thread.combined}% · تغيّر Hue متوسط: ${overall.avgHue.toFixed(1)}°). تحقّق بعينك من تحوّل اللونين المرجعيين لهذه الفئة.`;
  } else if (maxZoneShift >= 9) {
    status = 'warning';
    reason = `التغيّر اللوني متوسط (${maxZoneShift}%). قد تكون زاوية الإمالة صغيرة أو الإضاءة خافتة؛ جرّب إمالة الورقة بزاوية أوضح تحت ضوء الغرفة.`;
  } else {
    status = 'warning';
    reason = `لم يُرصد تغيّر لوني قوي بين الصورتين (${maxZoneShift}%). إذا كانت الورقة إصداراً محسّناً (5,000 فأكثر) فهذا يستدعي تدقيقاً يدوياً مباشراً؛ أما إصدار 2003 وفئات 250–1,000 فلا تحتوي حبر SPARK.`;
  }

  return {
    meanHueShift: Number(overall.avgHue.toFixed(1)),
    meanSatShift: Number(overall.avgSat.toFixed(3)),
    sparkRegionShift: spark.combined,
    threadRegionShift: thread.combined,
    overallShift: overall.combined,
    status,
    reason,
  };
}

export async function runLocalAnalysis(params: {
  images: Partial<Record<CaptureRole, { dataUrl: string; quality: ImageQualityReport }>>;
  selectedDenomination: DenominationChoice;
}): Promise<LocalAnalysisResult> {
  const { images, selectedDenomination } = params;
  const frontEntry = images.front;
  if (!frontEntry) {
    throw new Error('صورة الوجه الأمامي مطلوبة لبدء التحليل.');
  }

  const frontImg = await loadImage(frontEntry.dataUrl);
  const aspectRatio = estimateAspectRatio(frontImg, selectedDenomination);
  const colorUniformity = analyzeColorUniformity(frontImg);
  const fourHoles = detectFourHolesAnomalies(frontImg);

  let backlightVisibility: LocalAnalysisResult['backlightVisibility'] = null;
  if (images.backlight) {
    const blImg = await loadImage(images.backlight.dataUrl);
    backlightVisibility = analyzeBacklight(blImg);
  }

  let tiltDelta: TiltDeltaReport | null = null;
  if (images.tilt1 && images.tilt2) {
    tiltDelta = await computeTiltDelta(images.tilt1.dataUrl, images.tilt2.dataUrl);
  }

  const qualityByRole: Partial<Record<CaptureRole, ImageQualityReport>> = {};
  (Object.keys(images) as CaptureRole[]).forEach((role) => {
    const entry = images[role];
    if (entry) qualityByRole[role] = entry.quality;
  });

  return {
    qualityByRole,
    aspectRatio,
    colorUniformity,
    fourHoles,
    backlightVisibility,
    tiltDelta,
  };
}
