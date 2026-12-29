import { PeriodFilter, UnitCode } from '../shared/types';
import { collectAndMaskPiiClone } from '../shared/patientPrivacy';
import { isSupabaseEnabled } from './supabase';
import { handleSupabaseApiRequest } from './supabaseService';
import {
  applyClientPrivacyTransform,
  isPrivacyUnmaskActive,
  mergeSessionVaultEntries,
} from './privacySession';

let memoryToken = '';
const inflightGets = new Map<string, Promise<unknown>>();

export function setAuthToken(token: string) {
  memoryToken = token;
}

export function getAuthToken(): string {
  return memoryToken;
}

const SKIP_CLIENT_VAULT_CAPTURE_PREFIXES = [
  '/api/auth',
  '/api/users',
  '/api/masters',
  '/api/targets',
  '/api/roles',
  '/api/privacy',
  '/api/admin',
  '/api/ai',
  '/api/reports/log',
];

function extractPendingVaultEntries(url: string, options: RequestInit) {
  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH') return [];
  if (!isPrivacyUnmaskActive() || !options.body || typeof options.body !== 'string') return [];
  const cleanPath = url.split('?')[0];
  if (
    SKIP_CLIENT_VAULT_CAPTURE_PREFIXES.some(
      (prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`)
    )
  ) {
    return [];
  }
  try {
    const parsed = JSON.parse(options.body);
    if (!parsed || typeof parsed !== 'object') return [];
    return collectAndMaskPiiClone(parsed).entries;
  } catch {
    return [];
  }
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  if (isSupabaseEnabled) {
    const result = await handleSupabaseApiRequest<T>(url, options);
    return applyClientPrivacyTransform(result, url);
  }
  const method = (options.method || 'GET').toUpperCase();
  const canDedupe = method === 'GET' && !options.signal;
  const unmaskFlag = isPrivacyUnmaskActive() ? '1' : '0';
  const dedupeKey = canDedupe ? `${memoryToken}::${unmaskFlag}::${url}` : '';
  if (canDedupe) {
    const existing = inflightGets.get(dedupeKey);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const pendingVaultEntries = extractPendingVaultEntries(url, options);

  const run = async (): Promise<T> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };
    if (memoryToken) {
      headers.Authorization = `Bearer ${memoryToken}`;
    }
    const res = await fetch(url, { ...options, headers });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    if (text) {
      try {
        json = JSON.parse(text) as Record<string, unknown>;
      } catch {
        json = { error: text };
      }
    }
    if (!res.ok) {
      const errMsg = typeof json.error === 'string' ? json.error : `Permintaan gagal (${res.status})`;
      throw new Error(errMsg);
    }
    if (pendingVaultEntries.length > 0) {
      mergeSessionVaultEntries(pendingVaultEntries);
    }
    return applyClientPrivacyTransform(json as unknown as T, url);
  };

  const promise = run();
  if (canDedupe) {
    inflightGets.set(dedupeKey, promise);
    promise.finally(() => {
      if (inflightGets.get(dedupeKey) === promise) {
        inflightGets.delete(dedupeKey);
      }
    });
  }
  return promise;
}

export function buildFilterQuery(unitScope: UnitCode | 'ALL', filter: PeriodFilter): string {
  const p = new URLSearchParams({
    unit: unitScope,
    periodeTipe: filter.periodeTipe,
    tahun: String(filter.tahun),
    periodeBulan: filter.periodeBulan,
    triwulan: filter.triwulan,
    startDate: filter.startDate,
    endDate: filter.endDate,
  });
  return p.toString();
}
