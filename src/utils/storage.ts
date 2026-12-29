import { BundleSerialEntry, DenominationChoice, ScanRecord } from '../types/scanner';

const HISTORY_KEY = 'iqd_checker_history_v1';
const BUNDLE_KEY = 'iqd_checker_bundle_v1';
const MAX_HISTORY = 40;

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeSerial(input: string): string {
  const replaced = input
    .trim()
    .split('')
    .map((ch) => ARABIC_INDIC_MAP[ch] ?? ch)
    .join('');
  return replaced.replace(/[\s\-_]+/g, '').toUpperCase();
}

export function loadHistory(): ScanRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(records: ScanRecord[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, MAX_HISTORY)));
  } catch {
    // Gracefully handle quota exceeded (e.g., drop thumbnails on oldest items)
    try {
      const compact = records.slice(0, 20).map((r) => ({ ...r, thumbnailUrl: '' }));
      localStorage.setItem(HISTORY_KEY, JSON.stringify(compact));
    } catch {
      // Ignore persistent storage errors
    }
  }
}

export function addScanRecord(record: ScanRecord): ScanRecord[] {
  const existing = loadHistory();
  const updated = [record, ...existing.filter((item) => item.id !== record.id)].slice(0, MAX_HISTORY);
  saveHistory(updated);
  return updated;
}

export function deleteScanRecord(id: string): ScanRecord[] {
  const updated = loadHistory().filter((item) => item.id !== id);
  saveHistory(updated);
  return updated;
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function checkSerialDuplicate(serial: string, excludeRecordId?: string): {
  isDuplicate: boolean;
  matchedIn: 'history' | 'bundle' | null;
  normalized: string;
} {
  const norm = normalizeSerial(serial);
  if (norm.length < 4) {
    return { isDuplicate: false, matchedIn: null, normalized: norm };
  }
  const history = loadHistory();
  const hitHistory = history.some(
    (item) => item.id !== excludeRecordId && normalizeSerial(item.serialNumber) === norm
  );
  if (hitHistory) {
    return { isDuplicate: true, matchedIn: 'history', normalized: norm };
  }
  const bundle = loadBundleEntries();
  const hitBundle = bundle.some((item) => item.normalized === norm);
  if (hitBundle) {
    return { isDuplicate: true, matchedIn: 'bundle', normalized: norm };
  }
  return { isDuplicate: false, matchedIn: null, normalized: norm };
}

export function loadBundleEntries(): BundleSerialEntry[] {
  try {
    const raw = localStorage.getItem(BUNDLE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBundleEntries(entries: BundleSerialEntry[]): void {
  try {
    localStorage.setItem(BUNDLE_KEY, JSON.stringify(entries.slice(0, 200)));
  } catch {
    // Ignore
  }
}

export function addBundleSerial(serial: string, denomination: DenominationChoice): {
  entries: BundleSerialEntry[];
  added: BundleSerialEntry | null;
} {
  const normalized = normalizeSerial(serial);
  if (normalized.length < 3) {
    return { entries: loadBundleEntries(), added: null };
  }
  const existing = loadBundleEntries();
  const history = loadHistory();
  const dupInExisting = existing.some((e) => e.normalized === normalized);
  const dupInHistory = history.some((h) => normalizeSerial(h.serialNumber) === normalized);
  const isDuplicate = dupInExisting || dupInHistory;

  const entry: BundleSerialEntry = {
    id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    serial: serial.trim(),
    normalized,
    denomination,
    addedAt: Date.now(),
    isDuplicate,
  };

  // Also mark previous matching entries in the bundle as duplicates
  const next = [
    entry,
    ...existing.map((item) =>
      item.normalized === normalized ? { ...item, isDuplicate: true } : item
    ),
  ];
  saveBundleEntries(next);
  return { entries: next, added: entry };
}

export function removeBundleEntry(id: string): BundleSerialEntry[] {
  const remaining = loadBundleEntries().filter((e) => e.id !== id);
  const counts = new Map<string, number>();
  remaining.forEach((e) => counts.set(e.normalized, (counts.get(e.normalized) ?? 0) + 1));
  const history = loadHistory();
  const historySet = new Set(history.map((h) => normalizeSerial(h.serialNumber)).filter(Boolean));

  const recomputed = remaining.map((e) => ({
    ...e,
    isDuplicate: (counts.get(e.normalized) ?? 0) > 1 || historySet.has(e.normalized),
  }));
  saveBundleEntries(recomputed);
  return recomputed;
}

export function clearBundleEntries(): void {
  try {
    localStorage.removeItem(BUNDLE_KEY);
  } catch {
    // Ignore
  }
}
