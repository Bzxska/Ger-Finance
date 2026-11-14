import { ExchangeRatesMap } from '../types/finance';
import { getTodayISO } from '../utils/finance';

export interface FetchedFxRatesResult {
  rates: ExchangeRatesMap;
  updatedDateISO: string;
  providerName: string;
}

export interface FxSyncMeta {
  syncedDayISO: string;
  updatedDateISO: string;
  providerName: string;
}

const FX_AUTOSYNC_STORAGE_PREFIX = 'ger_finance_fx_autosync_';
const FX_META_STORAGE_PREFIX = 'ger_finance_fx_meta_';

const PRIMARY_FX_ENDPOINT = 'https://open.er-api.com/v6/latest/USD';
const FALLBACK_FX_ENDPOINT =
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json';

function sanitizeRate(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 10000000) {
    return null;
  }
  return Math.round(value * 10000) / 10000;
}

function parseDateISO(raw: unknown): string {
  if (typeof raw === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
      return raw.trim();
    }
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return getTodayISO();
}

function parseOpenErApiPayload(payload: unknown): FetchedFxRatesResult | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  if (obj.result && obj.result !== 'success') return null;
  const ratesObj = obj.rates as Record<string, unknown> | undefined;
  if (!ratesObj || typeof ratesObj !== 'object') return null;

  const mnt = sanitizeRate(ratesObj.MNT);
  const eur = sanitizeRate(ratesObj.EUR);
  const cny = sanitizeRate(ratesObj.CNY);
  if (mnt === null || eur === null || cny === null) return null;

  return {
    rates: { USD: 1, MNT: mnt, EUR: eur, CNY: cny },
    updatedDateISO: parseDateISO(obj.time_last_update_utc),
    providerName: 'ExchangeRate-API',
  };
}

function parseCurrencyApiPayload(payload: unknown): FetchedFxRatesResult | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  const usdObj = obj.usd as Record<string, unknown> | undefined;
  if (!usdObj || typeof usdObj !== 'object') return null;

  const mnt = sanitizeRate(usdObj.mnt);
  const eur = sanitizeRate(usdObj.eur);
  const cny = sanitizeRate(usdObj.cny);
  if (mnt === null || eur === null || cny === null) return null;

  return {
    rates: { USD: 1, MNT: mnt, EUR: eur, CNY: cny },
    updatedDateISO: parseDateISO(obj.date),
    providerName: 'Currency API',
  };
}

async function fetchJsonWithTimeout(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs = 7000
): Promise<unknown> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      signal: controller?.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const defaultFetch: typeof fetch = (input, init) => globalThis.fetch(input, init);

export async function fetchDailyUsdRates(
  fetchImpl: typeof fetch = defaultFetch
): Promise<FetchedFxRatesResult> {
  try {
    const primaryPayload = await fetchJsonWithTimeout(PRIMARY_FX_ENDPOINT, fetchImpl);
    const parsed = parseOpenErApiPayload(primaryPayload);
    if (parsed) return parsed;
  } catch {
    // Fall through to secondary mirror
  }

  const fallbackPayload = await fetchJsonWithTimeout(FALLBACK_FX_ENDPOINT, fetchImpl);
  const parsedFallback = parseCurrencyApiPayload(fallbackPayload);
  if (!parsedFallback) {
    throw new Error('Exchange rate feed returned an unexpected format.');
  }
  return parsedFallback;
}

export function getFxAutoSyncPref(scopeKey: string): boolean {
  try {
    const saved = window.localStorage.getItem(`${FX_AUTOSYNC_STORAGE_PREFIX}${scopeKey}`);
    return saved !== '0';
  } catch {
    return true;
  }
}

export function setFxAutoSyncPref(scopeKey: string, enabled: boolean): void {
  try {
    window.localStorage.setItem(`${FX_AUTOSYNC_STORAGE_PREFIX}${scopeKey}`, enabled ? '1' : '0');
  } catch {
    // ignore storage failures
  }
}

export function getLastFxSyncMeta(scopeKey: string): FxSyncMeta | null {
  try {
    const raw = window.localStorage.getItem(`${FX_META_STORAGE_PREFIX}${scopeKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FxSyncMeta>;
    if (
      typeof parsed.syncedDayISO === 'string' &&
      typeof parsed.updatedDateISO === 'string' &&
      typeof parsed.providerName === 'string'
    ) {
      return {
        syncedDayISO: parsed.syncedDayISO,
        updatedDateISO: parsed.updatedDateISO,
        providerName: parsed.providerName,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function setLastFxSyncMeta(scopeKey: string, meta: FxSyncMeta | null): void {
  try {
    const key = `${FX_META_STORAGE_PREFIX}${scopeKey}`;
    if (!meta) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(meta));
    }
  } catch {
    // ignore storage failures
  }
}
