import { PeriodFilter, UnitCode } from '../shared/types';
import { isSupabaseEnabled } from './supabase';
import { handleSupabaseApiRequest } from './supabaseService';

let memoryToken = '';

export function setAuthToken(token: string) {
  memoryToken = token;
}

export function getAuthToken(): string {
  return memoryToken;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  if (isSupabaseEnabled) {
    return handleSupabaseApiRequest<T>(url, options);
  }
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
  return json as unknown as T;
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
