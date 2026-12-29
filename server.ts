import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGES = 5;
const MAX_BASE64_LENGTH = 5_500_000; // ~4MB raw image
const DEFAULT_MODEL = 'gemini-helium';

const ALLOWED_DENOMINATIONS = new Set(['auto', '250', '500', '1000', '5000', '10000', '25000', '50000']);

const FORENSIC_SYSTEM_INSTRUCTION = `أنت محلل بصري متخصص في العلامات الظاهرية للأوراق النقدية العراقية (الدينار العراقي).
مهمتك فحص الصور المرفقة بموضوعية صارمة وإرجاع كائن JSON مطابق للمخطط المطلوب فقط.

قواعد المصداقية والأمانة العلمية (إلزامية):
1. يُمنع منعاً باتاً الجزم بأن الورقة "أصلية 100%" أو "مزورة 100%". قدّم فقط تقييم تطابق بصري ومؤشرات خطر محتملة.
2. يُمنع منعاً باتاً تقييم أي علامة لمسية (ملمس الورق، بروز الطباعة الغائرة، الأشرطة/الدوائر البارزة)، أو مغناطيسية (MG)، أو تحت الحمراء (IR)، أو فوق البنفسجية (UV 365nm) من صورة كاميرا عادية. يجب وضع حالة "not_visible" لهذه العلامات دائماً مع سبب مختصر يوضح أنها تتطلب فحصاً يدوياً أو جهازاً مختصاً.
3. قاعدة التمييز الحرجة للإصدارات:
   - الإصدارات القديمة (2003) لا تزال متداولة قانونياً بالتوازي مع الإصدارات المحسّنة (2013–2018) والأحدث.
   - عدم وجود حبر متغير اللون (SPARK) أو نافذة شفافة أو أشرطة بارزة على ورقة قديمة مؤرخة 2003 لا يُعد دليلاً على التزوير.
   - إصدار 1,000 دينار الجديد (2018) يحمل شعار إدراج الأهوار (مشحوف وشمس/نجمة آشورية) ولا يُشترط فيه حبر SPARK.
   - بعض إصدارات 2018 فصاعداً تحمل الاسم المطبوع للمحافظ بدلاً من التوقيع اليدوي.
   - فئة 50,000 دينار أضيق وأقصر من فئتي 10,000 و25,000 (نحو 156–160 × 65 ملم).
4. ركّز في الفحص على ما يظهر فعلاً في الصور فقط:
   - الفئة المكتشفة والإصدار المحتمل (2003_old | 2013_2018_enhanced | newer | unknown).
   - تصميم الوجه الأمامي والخلفي وتطابقهما إن توفرت الصورتان.
   - دقة الطباعة والزخارف والنصوص العربية والأرقام وتناسق الألوان.
   - الرقم التسلسلي: إن كان مقروءاً بوضوح في الموضعين داخل نفس الورقة فقيّم تطابقهما (تجنب التخمين إذا كان مشوشاً).
   - رصد أي آثار ترقيع دائرية أو بقع مرممة قد تشير إلى "الأوراق المثقَّبة بأربع ثقوب" (أوراق مبطلة مسروقة مرممة)، أو قصّ غير مستوٍ للحواف.
   - إن توفرت صورة إضاءة خلفية (backlight): افحص العلامة المائية (رأس الحصان، والرقم 50000 المضيء في الخمسين ألفاً)، اتصال خيط الأمان، العلامة المتطابقة (النخلة الآشورية)، والنافذة الشفافة.
   - إن توفرت صورتا إمالة (tilt1 و tilt2): افحص هل يظهر تغير لوني مرئي في منطقة SPARK وخيط الأمان العريض RollingStar.
5. إذا لم تكن الصورة كافية أو لم تظهر علامة معينة بوضوح، ضع "not_visible" مع سبب واضح بالعربية.
6. اجعل كل النصوص والشروحات بالعربية الفصحى الواضحة والمختصرة.`;

const ANALYSIS_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    detectedDenomination: {
      type: 'string',
      enum: ['250', '500', '1000', '5000', '10000', '25000', '50000', 'unknown'],
      description: 'Detected IQD denomination or unknown.',
    },
    detectedEdition: {
      type: 'string',
      enum: ['2003_old', '2013_2018_enhanced', 'newer', 'unknown'],
      description: 'Likely banknote edition.',
    },
    confidence: {
      type: 'number',
      description: 'Confidence score between 0 and 100 reflecting visual clarity and certainty.',
    },
    serialMatchStatus: {
      type: 'string',
      enum: ['pass', 'warning', 'fail', 'not_visible'],
    },
    serialFrontReadings: {
      type: 'array',
      items: { type: 'string' },
      description: 'Any clearly legible serial numbers read from the front face.',
    },
    fourHolesSuspicion: {
      type: 'string',
      enum: ['none_visible', 'possible', 'high'],
      description: 'Visual suspicion of patched four-hole canceled notes.',
    },
    trimmingAndPrintQuality: {
      type: 'string',
      enum: ['pass', 'warning', 'fail', 'not_visible'],
    },
    checks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          category: {
            type: 'string',
            enum: ['optical', 'backlight', 'tilt', 'serial', 'condition', 'non_optical'],
          },
          status: {
            type: 'string',
            enum: ['pass', 'warning', 'fail', 'not_visible'],
          },
          reason: { type: 'string' },
        },
        required: ['id', 'label', 'category', 'status', 'reason'],
      },
    },
    summaryAr: {
      type: 'string',
      description: 'Practical concise Arabic summary without claiming 100% authenticity or forgery.',
    },
  },
  required: [
    'detectedDenomination',
    'detectedEdition',
    'confidence',
    'serialMatchStatus',
    'serialFrontReadings',
    'fourHolesSuspicion',
    'trimmingAndPrintQuality',
    'checks',
    'summaryAr',
  ],
};

interface AnalyzeImagePayload {
  role: 'front' | 'back' | 'backlight' | 'tilt1' | 'tilt2';
  mimeType: string;
  base64: string;
}

const VALID_ROLES = new Set(['front', 'back', 'backlight', 'tilt1', 'tilt2']);
const ROLE_LABELS_AR: Record<string, string> = {
  front: 'الوجه الأمامي (إضاءة مباشرة)',
  back: 'الوجه الخلفي (إضاءة مباشرة)',
  backlight: 'صورة الإضاءة الخلفية (Backlight)',
  tilt1: 'صورة الإمالة الأولى (Tilt 1)',
  tilt2: 'صورة الإمالة الثانية (Tilt 2)',
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const aiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    res.json({
      ok: true,
      aiAvailable: aiConfigured,
      model: DEFAULT_MODEL,
    });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'التحليل بالذكاء الاصطناعي غير متوفر حالياً على الخادم. يمكنك متابعة الاعتماد على المحرك المحلي وقائمة التحقق اليدوية.',
        code: 'AI_UNAVAILABLE',
      });
      return;
    }

    const body = req.body as {
      images?: unknown;
      selectedDenomination?: unknown;
      mode?: unknown;
      userSerial?: unknown;
    };

    if (!Array.isArray(body?.images) || body.images.length === 0 || body.images.length > MAX_IMAGES) {
      res.status(400).json({
        error: 'يجب إرسال صورة واحدة على الأقل (وبحد أقصى 5 صور) للتحليل.',
      });
      return;
    }

    const selectedDenomination =
      typeof body.selectedDenomination === 'string' && ALLOWED_DENOMINATIONS.has(body.selectedDenomination)
        ? body.selectedDenomination
        : 'auto';
    const mode = body.mode === 'advanced' ? 'advanced' : 'quick';
    const userSerial = typeof body.userSerial === 'string' ? body.userSerial.slice(0, 40).trim() : '';

    const validImages: AnalyzeImagePayload[] = [];
    for (const item of body.images) {
      if (!item || typeof item !== 'object') {
        res.status(400).json({ error: 'بيانات الصورة غير صالحة.' });
        return;
      }
      const { role, mimeType, base64 } = item as Record<string, unknown>;
      if (
        typeof role !== 'string' ||
        !VALID_ROLES.has(role) ||
        typeof mimeType !== 'string' ||
        !ALLOWED_MIME_TYPES.has(mimeType) ||
        typeof base64 !== 'string' ||
        base64.length < 100 ||
        base64.length > MAX_BASE64_LENGTH
      ) {
        res.status(400).json({ error: 'صيغة أو حجم إحدى الصور غير مدعوم للتحليل.' });
        return;
      }
      const cleanedBase64 = base64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      if (!/^[A-Za-z0-9+/=]+$/.test(cleanedBase64)) {
        res.status(400).json({ error: 'بيانات ترميز الصورة غير صالحة.' });
        return;
      }
      validImages.push({
        role: role as AnalyzeImagePayload['role'],
        mimeType,
        base64: cleanedBase64,
      });
    }

    const contextLines = [
      `وضع الفحص: ${mode === 'advanced' ? 'فحص متقدم (متعدد الخطوات)' : 'فحص سريع (صورة واحدة)'}`,
      `الفئة المختارة من المستخدم: ${selectedDenomination === 'auto' ? 'تعرف تلقائي' : `${selectedDenomination} دينار عراقي`}`,
      userSerial ? `الرقم التسلسلي الذي أدخله المستخدم للمقارنة: ${userSerial}` : 'لم يُدخل المستخدم رقماً تسلسلياً يدوياً.',
      `الصور المرفقة بالترتيب: ${validImages.map((img) => ROLE_LABELS_AR[img.role]).join('، ')}.`,
      'أدرج دائماً في مصفوفة checks عناصر غير مرئية بحالة not_visible لكل من: الملمس والطباعة البارزة (tactile)، والأشعة فوق البنفسجية (uv)، والحبر المغناطيسي (mg).',
      'قيّم فقط العلامات التي تدعمها الصور المرفقة فعلياً بدقة وحذر.',
    ];

    const inputBlocks: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [];

    for (const img of validImages) {
      inputBlocks.push({
        type: 'text',
        text: `صورة: ${ROLE_LABELS_AR[img.role]}`,
      });
      inputBlocks.push({
        type: 'image',
        mime_type: img.mimeType,
        data: img.base64,
      });
    }

    inputBlocks.push({
      type: 'text',
      text: contextLines.join('\n'),
    });

    try {
      const interaction = await ai.interactions.create({
        model: DEFAULT_MODEL,
        system_instruction: FORENSIC_SYSTEM_INSTRUCTION,
        input: inputBlocks,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ANALYSIS_RESPONSE_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'لم يُرجع نموذج التحليل البصري نتيجة صالحة. أعد المحاولة أو اعتمد على الفحص المحلي.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json({
        ok: true,
        model: DEFAULT_MODEL,
        analysis: parsed,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      console.error('Gemini visual analysis error:', message);
      const status =
        message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : message.includes('401') || message.includes('403') || message.includes('API_KEY')
            ? 502
            : 500;
      const userMessage =
        status === 429
          ? 'تم تجاوز حد الطلبات المؤقت لخدمة التحليل البصري. انتظر قليلاً ثم أعد المحاولة.'
          : 'تعذر إتمام التحليل بالذكاء الاصطناعي في الوقت الحالي. يمكنك الاعتماد على نتائج الفحص المحلي وقائمة التحقق اليدوية.';
      res.status(status).json({ error: userMessage });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath, { index: false }));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
