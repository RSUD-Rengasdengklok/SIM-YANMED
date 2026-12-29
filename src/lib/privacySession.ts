import {
  hydratePiiInPayload,
  maskPiiInPayload,
  mergeVaultEntries,
  type PiiVaultEntry,
  type PiiVaultMap,
} from '../shared/patientPrivacy';

// Strictly held in JS memory only (never persisted to localStorage or sessionStorage)
let unmaskActive = false;
let unlockedAtMs: number | null = null;
let memoryVaultMap: PiiVaultMap = {};
const listeners = new Set<() => void>();

export const PRIVACY_AUTO_LOCK_MS = 15 * 60 * 1000; // 15 minutes

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

export function isPrivacyUnmaskActive(): boolean {
  return unmaskActive;
}

export function getPrivacyUnlockedAt(): number | null {
  return unlockedAtMs;
}

export function getPrivacyVaultMap(): PiiVaultMap {
  return memoryVaultMap;
}

export function setPrivacyUnmaskSession(vault: PiiVaultMap): void {
  memoryVaultMap = { ...vault };
  unmaskActive = true;
  unlockedAtMs = Date.now();
  notifyListeners();
}

export function mergeSessionVaultEntries(entries: PiiVaultEntry[]): void {
  if (!unmaskActive || entries.length === 0) return;
  if (mergeVaultEntries(memoryVaultMap, entries)) {
    notifyListeners();
  }
}

export function clearPrivacyUnmaskSession(): void {
  const wasActive = unmaskActive || Object.keys(memoryVaultMap).length > 0;
  unmaskActive = false;
  unlockedAtMs = null;
  memoryVaultMap = {};
  if (wasActive) {
    notifyListeners();
  }
}

export function subscribePrivacySession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function applyClientPrivacyTransform<T>(payload: T, requestUrl: string): T {
  const cleanUrl = requestUrl.split('?')[0];
  // Never transform the privacy vault endpoint itself
  if (cleanUrl === '/api/privacy/unmask' || cleanUrl === '/api/privacy/status') {
    return payload;
  }
  const masked = maskPiiInPayload(payload);
  if (unmaskActive && Object.keys(memoryVaultMap).length > 0) {
    return hydratePiiInPayload(masked, memoryVaultMap);
  }
  return masked;
}
