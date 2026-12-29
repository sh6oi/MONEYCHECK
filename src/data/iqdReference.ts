import { DenominationValue, EditionKey } from '../types/scanner';

export interface DenominationEdition {
  key: EditionKey;
  label: string;
  years: string;
  frontMotif: string;
  backMotif: string;
  governorSignatureNote: string;
  hasSpark: boolean;
  sparkTransition?: string;
  hasRollingStar: boolean;
  rollingStarTransition?: string;
  hasClearWindow: boolean;
  clearWindowMotif?: string;
  hasSeeThroughRegister: boolean;
  seeThroughMotif?: string;
  hasTactileMarks: boolean;
  tactileLabel: string;
  tactileShape: 'circle' | 'bar' | 'none';
  tactileCount: number;
  notes: string[];
}

export interface DenominationSpec {
  value: DenominationValue;
  numericValue: number;
  titleAr: string;
  shortLabel: string;
  sizeCategory: 'small' | 'large';
  dimensionsMm: {
    widthMin: number;
    widthMax: number;
    heightMin: number;
    heightMax: number;
    label: string;
  };
  aspectRatio: number; // width / height average
  aspectTolerance: number;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    bgLight: string;
  };
  watermark: string;
  securityThread: string;
  uvFeature: string;
  hasSparkAny: boolean;
  hasClearWindowAny: boolean;
  specialSizeWarning?: string;
  editions: DenominationEdition[];
  diagramHighlights: {
    watermarkBox: { x: number; y: number; w: number; h: number; label: string };
    threadX: number; // percentage across note width
    sparkBox?: { x: number; y: number; w: number; h: number; label: string };
    windowBox?: { x: number; y: number; w: number; h: number; label: string };
    registerBox?: { x: number; y: number; w: number; h: number; label: string };
  };
}

export const IQD_REFERENCE_DATABASE: DenominationSpec[] = [
  {
    value: '250',
    numericValue: 250,
    titleAr: '250 دينار',
    shortLabel: '٢٥٠',
    sizeCategory: 'small',
    dimensionsMm: { widthMin: 130, widthMax: 130, heightMin: 65, heightMax: 65, label: '130 × 65 ملم' },
    aspectRatio: 130 / 65,
    aspectTolerance: 0.14,
    palette: {
      primary: '#2B5B84',
      secondary: '#7BA1C2',
      accent: '#1E3A5F',
      bgLight: '#EFF5FA',
    },
    watermark: 'رأس حصان عربي',
    securityThread: 'خيط أمان صلب رفيع',
    uvFeature: 'ألياف أمنية وأرقام مضيئة تحت UV 365nm دون توهج الورقة كاملة',
    hasSparkAny: false,
    hasClearWindowAny: false,
    editions: [
      {
        key: '2013_2018_enhanced',
        label: 'الإصدار المحسّن (2013+)',
        years: '2013 فصاعداً',
        frontMotif: 'الإسطرلاب العربي',
        backMotif: 'الملوية في سامراء',
        governorSignatureNote: 'إصدارات 2018 فصاعداً قد تحمل اسم المحافظ مطبوعاً بدلاً من التوقيع اليدوي.',
        hasSpark: false,
        hasRollingStar: false,
        hasClearWindow: false,
        hasSeeThroughRegister: false,
        hasTactileMarks: true,
        tactileLabel: 'دائرة بارزة واحدة على الحافة اليسرى',
        tactileShape: 'circle',
        tactileCount: 1,
        notes: ['خيط أمان صلب', 'لا تتضمن حبر SPARK المتغير', 'مقاس صغير مميز'],
      },
      {
        key: '2003_old',
        label: 'الإصدار القديم (2003)',
        years: '2003–2012',
        frontMotif: 'الإسطرلاب العربي',
        backMotif: 'الملوية في سامراء',
        governorSignatureNote: 'يحمل توقيع المحافظ اليدوي لتلك الحقبة.',
        hasSpark: false,
        hasRollingStar: false,
        hasClearWindow: false,
        hasSeeThroughRegister: false,
        hasTactileMarks: false,
        tactileLabel: 'بدون دوائر بارزة للمكفوفين في الإصدار الأول (قانوني)',
        tactileShape: 'none',
        tactileCount: 0,
        notes: ['متداولة قانونياً بالتوازي مع الإصدارات الأحدث'],
      },
    ],
    diagramHighlights: {
      watermarkBox: { x: 74, y: 24, w: 18, h: 52, label: 'رأس حصان' },
      threadX: 54,
    },
  },
  {
    value: '500',
    numericValue: 500,
    titleAr: '500 دينار',
    shortLabel: '٥٠٠',
    sizeCategory: 'small',
    dimensionsMm: { widthMin: 142, widthMax: 142, heightMin: 66, heightMax: 67, label: '142 × 66–67 ملم' },
    aspectRatio: 142 / 66.5,
    aspectTolerance: 0.14,
    palette: {
      primary: '#2A7B76',
      secondary: '#7DB5B0',
      accent: '#1B4F4C',
      bgLight: '#EFF7F6',
    },
    watermark: 'رأس حصان عربي',
    securityThread: 'خيط أمان بنص عربي مقروء بالضوء النافذ',
    uvFeature: 'توهج الألياف والأرقام التسلسلية المخصصة فقط عند 365nm',
    hasSparkAny: false,
    hasClearWindowAny: false,
    editions: [
      {
        key: '2013_2018_enhanced',
        label: 'الإصدار المحسّن (2013+)',
        years: '2013 فصاعداً',
        frontMotif: 'سد دوكان',
        backMotif: 'الثور المجنح الآشوري',
        governorSignatureNote: 'بعض طبعات 2018+ تحمل الاسم المطبوع للمحافظ.',
        hasSpark: false,
        hasRollingStar: false,
        hasClearWindow: false,
        hasSeeThroughRegister: false,
        hasTactileMarks: true,
        tactileLabel: 'دائرتان بارزتان على الحافة اليسرى',
        tactileShape: 'circle',
        tactileCount: 2,
        notes: ['طباعة غائرة بارزة', 'خيط أمان بنص عربي', 'لا يوجد حبر SPARK'],
      },
      {
        key: '2003_old',
        label: 'الإصدار القديم (2003)',
        years: '2003–2012',
        frontMotif: 'سد دوكان',
        backMotif: 'الثور المجنح الآشوري',
        governorSignatureNote: 'توقيع المحافظ اليدوي.',
        hasSpark: false,
        hasRollingStar: false,
        hasClearWindow: false,
        hasSeeThroughRegister: false,
        hasTactileMarks: false,
        tactileLabel: 'بدون دوائر بارزة (قانوني)',
        tactileShape: 'none',
        tactileCount: 0,
        notes: ['لا تزال متداولة قانونياً'],
      },
    ],
    diagramHighlights: {
      watermarkBox: { x: 74, y: 22, w: 18, h: 56, label: 'رأس حصان' },
      threadX: 52,
    },
  },
  {
    value: '1000',
    numericValue: 1000,
    titleAr: '1,000 دينار',
    shortLabel: '١٬٠٠٠',
    sizeCategory: 'small',
    dimensionsMm: { widthMin: 142, widthMax: 142, heightMin: 66, heightMax: 66, label: '142 × 66 ملم' },
    aspectRatio: 142 / 66,
    aspectTolerance: 0.14,
    palette: {
      primary: '#8C6239',
      secondary: '#C9A77D',
      accent: '#593D22',
      bgLight: '#F9F4EE',
    },
    watermark: 'رأس حصان عربي',
    securityThread: 'خيط أمان بنص عربي متصل بالضوء النافذ',
    uvFeature: 'ألياف أمنية وأرقام تسلسلية متوهجة تحت UV 365nm',
    hasSparkAny: false,
    hasClearWindowAny: false,
    editions: [
      {
        key: 'newer',
        label: 'الإصدار الجديد (2018 — الأهوار)',
        years: '2018 فصاعداً',
        frontMotif: 'شعار إدراج الأهوار (مشحوف وشمس/نجمة آشورية)',
        backMotif: 'المدرسة المستنصرية في بغداد',
        governorSignatureNote: 'يحمل الاسم المطبوع للمحافظ في عدة طبعات أحدث من 2018.',
        hasSpark: false,
        hasRollingStar: false,
        hasClearWindow: false,
        hasSeeThroughRegister: false,
        hasTactileMarks: true,
        tactileLabel: '3 دوائر بارزة على الحافة اليسرى',
        tactileShape: 'circle',
        tactileCount: 3,
        notes: ['لا يُشترط وجود علامة SPARK في هذا الإصدار', 'شعار الأهوار بدلاً من الدينار الإسلامي'],
      },
      {
        key: '2003_old',
        label: 'الإصدار القديم (2003 — الدينار الإسلامي)',
        years: '2003–2017',
        frontMotif: 'الدينار الإسلامي الذهبي',
        backMotif: 'المدرسة المستنصرية في بغداد',
        governorSignatureNote: 'توقيع المحافظ؛ وبعض طبعات 2013+ أضيفت لها 3 دوائر بارزة.',
        hasSpark: false,
        hasRollingStar: false,
        hasClearWindow: false,
        hasSeeThroughRegister: false,
        hasTactileMarks: true,
        tactileLabel: '3 دوائر بارزة (في طبعات 2013+) أو بدونها في 2003',
        tactileShape: 'circle',
        tactileCount: 3,
        notes: ['الإصدار القديم متداول قانونياً بالتوازي مع إصدار 2018'],
      },
    ],
    diagramHighlights: {
      watermarkBox: { x: 75, y: 22, w: 17, h: 56, label: 'رأس حصان' },
      threadX: 50,
    },
  },
  {
    value: '5000',
    numericValue: 5000,
    titleAr: '5,000 دينار',
    shortLabel: '٥٬٠٠٠',
    sizeCategory: 'large',
    dimensionsMm: { widthMin: 158, widthMax: 159, heightMin: 78, heightMax: 79, label: '158–159 × 78–79 ملم' },
    aspectRatio: 158.5 / 78.5,
    aspectTolerance: 0.12,
    palette: {
      primary: '#1E4F8A',
      secondary: '#6B96C8',
      accent: '#133159',
      bgLight: '#EEF3FA',
    },
    watermark: 'رأس حصان عربي',
    securityThread: 'خيط RollingStar بعرض 4 ملم (أخضر ↔ أزرق) في المحسّن',
    uvFeature: 'توهج ألياف أمنية وأرقام تحت 365nm',
    hasSparkAny: true,
    hasClearWindowAny: true,
    editions: [
      {
        key: '2013_2018_enhanced',
        label: 'الإصدار المحسّن (2013–2023)',
        years: '2013 فصاعداً',
        frontMotif: 'شلال كلي علي بك في كردستان',
        backMotif: 'حصن الأخيضر في كربلاء',
        governorSignatureNote: 'إصدارات 2018+ قد تحمل اسم المحافظ مطبوعاً بدلاً من التوقيع اليدوي.',
        hasSpark: true,
        sparkTransition: 'أخضر ↔ أزرق',
        hasRollingStar: true,
        rollingStarTransition: 'أخضر ↔ أزرق (4 ملم)',
        hasClearWindow: true,
        clearWindowMotif: 'نافذة شفافة مدمجة',
        hasSeeThroughRegister: false,
        hasTactileMarks: true,
        tactileLabel: 'شريط بارز واحد على الحافة اليسرى',
        tactileShape: 'bar',
        tactileCount: 1,
        notes: ['SPARK يتحول بين الأخضر والأزرق عند الإمالة', 'خيط عريض RollingStar بعرض 4 ملم'],
      },
      {
        key: '2003_old',
        label: 'الإصدار القديم (2003)',
        years: '2003–2012',
        frontMotif: 'شلال كلي علي بك',
        backMotif: 'حصن الأخيضر',
        governorSignatureNote: 'توقيع المحافظ اليدوي.',
        hasSpark: false,
        hasRollingStar: false,
        hasClearWindow: false,
        hasSeeThroughRegister: false,
        hasTactileMarks: false,
        tactileLabel: 'بدون شريط بارز أو SPARK (متداولة قانونياً)',
        tactileShape: 'none',
        tactileCount: 0,
        notes: ['عدم وجود SPARK أو نافذة شفافة في ورقة مؤرخة 2003 ليس دليلاً على التزوير'],
      },
    ],
    diagramHighlights: {
      watermarkBox: { x: 74, y: 20, w: 18, h: 60, label: 'رأس حصان' },
      threadX: 43,
      sparkBox: { x: 18, y: 58, w: 16, h: 24, label: 'SPARK' },
      windowBox: { x: 6, y: 12, w: 11, h: 32, label: 'نافذة شفافة' },
    },
  },
  {
    value: '10000',
    numericValue: 10000,
    titleAr: '10,000 دينار',
    shortLabel: '١٠٬٠٠٠',
    sizeCategory: 'large',
    dimensionsMm: { widthMin: 170, widthMax: 170, heightMin: 78, heightMax: 78, label: '170 × 78 ملم' },
    aspectRatio: 170 / 78,
    aspectTolerance: 0.12,
    palette: {
      primary: '#2F6E49',
      secondary: '#7BB38F',
      accent: '#1D472E',
      bgLight: '#EFF6F1',
    },
    watermark: 'رأس حصان عربي',
    securityThread: 'خيط RollingStar بعرض 4 ملم (ذهبي ↔ أخضر/أزرق) في المحسّن',
    uvFeature: 'توهج ألياف أمنية وأرقام تحت UV 365nm',
    hasSparkAny: true,
    hasClearWindowAny: true,
    editions: [
      {
        key: '2013_2018_enhanced',
        label: 'الإصدار المعدّل (2013–2018+)',
        years: '2013 فصاعداً',
        frontMotif: 'نصب الحرية في بغداد',
        backMotif: 'المنارة الحدباء في الموصل',
        governorSignatureNote: 'بعض إصدارات 2018+ تحمل الاسم المطبوع للمحافظ بدلاً من التوقيع اليدوي.',
        hasSpark: true,
        sparkTransition: 'ذهبي ↔ أخضر',
        hasRollingStar: true,
        rollingStarTransition: 'ذهبي ↔ أخضر / أزرق (4 ملم)',
        hasClearWindow: true,
        clearWindowMotif: 'نافذة شفافة Varifeye',
        hasSeeThroughRegister: false,
        hasTactileMarks: true,
        tactileLabel: 'شريطان بارزان على الحافة اليسرى (2014+)',
        tactileShape: 'bar',
        tactileCount: 2,
        notes: ['نصب الحرية بدلاً من الحسن بن الهيثم', 'SPARK ذهبي ↔ أخضر'],
      },
      {
        key: '2003_old',
        label: 'الإصدار القديم (2003 — الحسن بن الهيثم)',
        years: '2003–2013',
        frontMotif: 'العالم الحسن بن الهيثم',
        backMotif: 'المنارة الحدباء في الموصل',
        governorSignatureNote: 'توقيع المحافظ اليدوي.',
        hasSpark: false,
        hasRollingStar: false,
        hasClearWindow: false,
        hasSeeThroughRegister: false,
        hasTactileMarks: false,
        tactileLabel: 'بدون شريطين بارزين أو SPARK (قانوني)',
        tactileShape: 'none',
        tactileCount: 0,
        notes: ['لا تزال متداولة قانونياً؛ لا تُحكم بالتزوير لغياب علامات 2014+'],
      },
    ],
    diagramHighlights: {
      watermarkBox: { x: 75, y: 20, w: 17, h: 60, label: 'رأس حصان' },
      threadX: 44,
      sparkBox: { x: 18, y: 55, w: 15, h: 26, label: 'SPARK' },
      windowBox: { x: 7, y: 12, w: 11, h: 30, label: 'Varifeye' },
    },
  },
  {
    value: '25000',
    numericValue: 25000,
    titleAr: '25,000 دينار',
    shortLabel: '٢٥٬٠٠٠',
    sizeCategory: 'large',
    dimensionsMm: { widthMin: 175, widthMax: 177, heightMin: 78, heightMax: 78, label: '175–177 × 78 ملم' },
    aspectRatio: 176 / 78,
    aspectTolerance: 0.12,
    palette: {
      primary: '#8B2635',
      secondary: '#C97B84',
      accent: '#591620',
      bgLight: '#FAF0F1',
    },
    watermark: 'رأس حصان عربي',
    securityThread: 'خيط RollingStar بعرض 4 ملم (بنفسجي ↔ أخضر) في المحسّن',
    uvFeature: 'توهج ألياف أمنية وأرقام تحت UV 365nm',
    hasSparkAny: true,
    hasClearWindowAny: true,
    editions: [
      {
        key: '2013_2018_enhanced',
        label: 'الإصدار المعدّل (2013+)',
        years: '2013 فصاعداً',
        frontMotif: 'فلاحة تحمل جرة مع جرار زراعي',
        backMotif: 'الملك حمورابي يتسلم الشريعة',
        governorSignatureNote: 'بعض طبعات 2018+ تحمل الاسم المطبوع للمحافظ.',
        hasSpark: true,
        sparkTransition: 'بنفسجي ↔ أخضر',
        hasRollingStar: true,
        rollingStarTransition: 'بنفسجي ↔ أخضر (4 ملم)',
        hasClearWindow: true,
        clearWindowMotif: 'نافذة شفافة Varifeye',
        hasSeeThroughRegister: false,
        hasTactileMarks: true,
        tactileLabel: '3 أشرطة بارزة على الحافة اليسرى',
        tactileShape: 'bar',
        tactileCount: 3,
        notes: ['أطول فئة نقدية عراقية متداولة (175–177 ملم)', 'SPARK بنفسجي ↔ أخضر'],
      },
      {
        key: '2003_old',
        label: 'الإصدار القديم (2003)',
        years: '2003–2012',
        frontMotif: 'فلاحة تحمل سنابل حنطة ودينار ذهبي',
        backMotif: 'مسلة حمورابي',
        governorSignatureNote: 'توقيع المحافظ اليدوي.',
        hasSpark: false,
        hasRollingStar: false,
        hasClearWindow: false,
        hasSeeThroughRegister: false,
        hasTactileMarks: false,
        tactileLabel: 'بدون 3 أشرطة بارزة أو SPARK (قانوني)',
        tactileShape: 'none',
        tactileCount: 0,
        notes: ['قانونية التداول بالتوازي مع الإصدار المعدّل'],
      },
    ],
    diagramHighlights: {
      watermarkBox: { x: 75, y: 18, w: 17, h: 64, label: 'رأس حصان' },
      threadX: 43,
      sparkBox: { x: 18, y: 54, w: 15, h: 27, label: 'SPARK' },
      windowBox: { x: 7, y: 12, w: 11, h: 30, label: 'Varifeye' },
    },
  },
  {
    value: '50000',
    numericValue: 50000,
    titleAr: '50,000 دينار',
    shortLabel: '٥٠٬٠٠٠',
    sizeCategory: 'large',
    dimensionsMm: { widthMin: 156, widthMax: 160, heightMin: 65, heightMax: 65, label: '156–160 × 65 ملم' },
    aspectRatio: 158 / 65,
    aspectTolerance: 0.12,
    palette: {
      primary: '#7A542E',
      secondary: '#C29D70',
      accent: '#4A3118',
      bgLight: '#F8F3EC',
    },
    watermark: 'رأس حصان عربي + رقم 50000 مائي مضيء (Electrotype)',
    securityThread: 'خيط RollingStar بعرض 4 ملم (بنفسجي ↔ أخضر)',
    uvFeature: 'توهج ألياف أمنية وأرقام تحت UV 365nm مع عنصر لمسي يظهر 50000 عند الإمالة',
    hasSparkAny: true,
    hasClearWindowAny: true,
    specialSizeWarning: 'انتبه: ورقة 50,000 أضيق وأقصر من فئتي 10,000 و25,000 دينار (156–160 × 65 ملم).',
    editions: [
      {
        key: 'newer',
        label: 'الإصدار المعتمد (2015 فصاعداً)',
        years: '2015 فصاعداً',
        frontMotif: 'ناعور ونخيل وشلال كلي علي بك وجرة آشورية',
        backMotif: 'صيادون في الأهوار ومضيف وخارطة دجلة والفرات',
        governorSignatureNote: 'بعض إصدارات 2018+ تحمل الاسم المطبوع للمحافظ بدلاً من التوقيع اليدوي.',
        hasSpark: true,
        sparkTransition: 'أزرق ↔ أخضر (الجرة الآشورية)',
        hasRollingStar: true,
        rollingStarTransition: 'بنفسجي ↔ أخضر (4 ملم)',
        hasClearWindow: true,
        clearWindowMotif: 'نافذة شفافة بشكل الملوية',
        hasSeeThroughRegister: true,
        seeThroughMotif: 'نخلة آشورية متطابقة بالضوء النافذ',
        hasTactileMarks: true,
        tactileLabel: '4 أشرطة بارزة على الحافة اليسرى + عنصر لمسي يظهر 50000 عند الإمالة',
        tactileShape: 'bar',
        tactileCount: 4,
        notes: [
          'أضيق وأقصر من 10,000 و25,000 دينار',
          'رقم 50000 مضيء (Electrotype) بجانب رأس الحصان',
          'علامة متطابقة (نخلة آشورية) تُرى بالضوء النافذ',
        ],
      },
    ],
    diagramHighlights: {
      watermarkBox: { x: 75, y: 18, w: 17, h: 64, label: 'رأس حصان + 50000' },
      threadX: 46,
      sparkBox: { x: 17, y: 54, w: 14, h: 30, label: 'الجرة SPARK' },
      windowBox: { x: 6, y: 12, w: 11, h: 32, label: 'ملوية شفافة' },
      registerBox: { x: 61, y: 15, w: 9, h: 24, label: 'نخلة متطابقة' },
    },
  },
];

export const DENOMINATION_MAP: Record<DenominationValue, DenominationSpec> = IQD_REFERENCE_DATABASE.reduce(
  (acc, item) => {
    acc[item.value] = item;
    return acc;
  },
  {} as Record<DenominationValue, DenominationSpec>
);

export const CRITICAL_RULES = [
  {
    id: 'legal_tender_2003',
    title: 'الإصدارات القديمة (2003) قانونية',
    body: 'الأوراق المؤرخة 2003 لا تزال متداولة قانونياً بالتوازي مع الإصدارات المحسّنة (2013–2023). غياب حبر SPARK أو الأشرطة البارزة في ورقة 2003 لا يُعد دليلاً على التزوير.',
    tone: 'warning' as const,
  },
  {
    id: 'governor_signature_2018',
    title: 'اسم المحافظ المطبوع (2018+)',
    body: 'بعض إصدارات 2018 فصاعداً تحمل الاسم المطبوع للمحافظ بدلاً من التوقيع اليدوي؛ هذا طبيعي في الطبعات الرسمية.',
    tone: 'neutral' as const,
  },
  {
    id: 'four_holes_scam',
    title: 'تحذير حرج: الأوراق المثقَّبة بأربع ثقوب',
    body: 'هناك أوراق أصلية في خامتها مبطلة ومعدة للإتلاف وسُرقت من فرع الموصل بعد 2014، ثم تُرمَّم ثقوبها الأربعة وتُباع. هذه الأوراق غير صالحة للتداول وتُصادر في المصارف.',
    tone: 'danger' as const,
  },
  {
    id: 'size_50k',
    title: 'قياس فئة 50,000 دينار',
    body: 'ورقة 50,000 دينار أضيق وأقصر (156–160 × 65 ملم) من فئتي 10,000 (170 × 78 ملم) و25,000 (175–177 × 78 ملم).',
    tone: 'warning' as const,
  },
];

export function getActiveEdition(
  denom: DenominationValue | 'unknown',
  editionKey?: EditionKey
): DenominationEdition | null {
  if (denom === 'unknown') return null;
  const spec = DENOMINATION_MAP[denom];
  if (!spec) return null;
  if (editionKey && editionKey !== 'unknown') {
    const exact = spec.editions.find((e) => e.key === editionKey);
    if (exact) return exact;
  }
  return spec.editions[0] ?? null;
}

export function getEditionDisplayName(edition: EditionKey): string {
  switch (edition) {
    case '2003_old':
      return 'الإصدار القديم (2003)';
    case '2013_2018_enhanced':
      return 'الإصدار المحسّن (2013–2018)';
    case 'newer':
      return 'إصدار حديث (2015–2023)';
    default:
      return 'غير محدد';
  }
}
