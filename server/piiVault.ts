import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { mergeVaultEntries, PiiVaultEntry, PiiVaultMap } from '../src/shared/patientPrivacy.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const VAULT_FILE = path.join(DATA_DIR, 'patient-pii-vault.json');

interface EncryptedVaultEnvelope {
  version: 1;
  alg: 'aes-256-gcm';
  iv: string;
  tag: string;
  ciphertext: string;
  updatedAt: string;
}

// Derive AES-256 key from PATIENT_PII_KEY env var when configured,
// otherwise use an ephemeral cryptographically random key for this server lifecycle (zero hardcoded secrets).
const ENV_KEY_RAW = (process.env.PATIENT_PII_KEY || '').trim();
const HAS_PERSISTENT_KEY = ENV_KEY_RAW.length > 0;
const VAULT_KEY: Buffer = HAS_PERSISTENT_KEY
  ? crypto.createHash('sha256').update(ENV_KEY_RAW, 'utf8').digest()
  : crypto.randomBytes(32);

let vaultCache: PiiVaultMap | null = null;

function encryptPayload(data: PiiVaultMap): EncryptedVaultEnvelope {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', VAULT_KEY, iv);
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    version: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
    updatedAt: new Date().toISOString(),
  };
}

function decryptPayload(envelope: EncryptedVaultEnvelope): PiiVaultMap {
  const iv = Buffer.from(envelope.iv, 'base64');
  const tag = Buffer.from(envelope.tag, 'base64');
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', VAULT_KEY, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  const parsed = JSON.parse(decrypted) as PiiVaultMap;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {};
  }
  return parsed;
}

function ensureLoaded(): PiiVaultMap {
  if (vaultCache) return vaultCache;
  try {
    if (fs.existsSync(VAULT_FILE)) {
      const raw = fs.readFileSync(VAULT_FILE, 'utf8');
      const envelope = JSON.parse(raw) as EncryptedVaultEnvelope;
      if (envelope && envelope.version === 1 && envelope.alg === 'aes-256-gcm' && envelope.ciphertext) {
        vaultCache = decryptPayload(envelope);
        return vaultCache;
      }
    }
  } catch {
    // Expected when server restarted without persistent PATIENT_PII_KEY; start clean vault in memory.
  }
  vaultCache = {};
  return vaultCache;
}

function persistVault(map: PiiVaultMap): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const envelope = encryptPayload(map);
    const tmp = `${VAULT_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(envelope), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, VAULT_FILE);
  } catch (err) {
    console.error('Failed to persist encrypted PII vault:', err);
  }
}

export function hasPersistentVaultKey(): boolean {
  return HAS_PERSISTENT_KEY;
}

export function recordVaultEntries(incoming: PiiVaultEntry[]): boolean {
  if (!Array.isArray(incoming) || incoming.length === 0) return false;
  const current = ensureLoaded();
  const changed = mergeVaultEntries(current, incoming);
  if (changed) {
    persistVault(current);
  }
  return changed;
}

export function getVaultMap(): PiiVaultMap {
  const current = ensureLoaded();
  const clone: PiiVaultMap = {};
  for (const [k, v] of Object.entries(current)) {
    clone[k] = { ...v };
  }
  return clone;
}

export function getVaultCount(): number {
  return Object.keys(ensureLoaded()).length;
}

export function clearVault(): void {
  vaultCache = {};
  try {
    if (fs.existsSync(VAULT_FILE)) {
      fs.unlinkSync(VAULT_FILE);
    }
  } catch (err) {
    console.error('Failed to clear encrypted PII vault:', err);
  }
}
