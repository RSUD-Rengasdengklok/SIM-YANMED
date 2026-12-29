import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AuditLogItem,
  BdrsBagStatus,
  BdrsBloodBag,
  BdrsComponentItem,
  BdrsRequest,
  BdrsRequestStatus,
  BdrsRestock,
  BdrsUtdSource,
  BloodGroup,
  CrossUnitReferral,
  FeatureKey,
  IgdBed,
  IgdPatient,
  IgdStaff,
  IgdZoneCode,
  IpiBed,
  IpiBedStatus,
  IpiBootstrapBundle,
  IpiEpisode,
  IpiLogRecord,
  IpiRefCategory,
  IpiRefItem,
  IpiShiftCensus,
  IpiSkpLog,
  IpiUnitCode,
  NotificationItem,
  PeriodFilter,
  RajalIdentifikasiSurvey,
  RajalJamBuka,
  RajalPoli,
  RajalRefItem,
  RajalSensus,
  RajalSkpKendalaLog,
  RajalStateBundle,
  RajalVisit,
  RajalYesNo,
  RanapBayiRawatGabung,
  RanapBayiStatus,
  RanapBed,
  RanapBedStatus,
  RanapBootstrapBundle,
  RanapEpisode,
  RanapQualityLog,
  RanapShiftCensus,
  RanapZoneCode,
  RhesusType,
  RmClaimInap,
  RmClaimJalan,
  RmClaimPending,
  RmDataLock,
  RmImportKind,
  RmImportSummary,
  RmLockModuleScope,
  RoleCode,
  RolePermissionsMap,
  ServiceRecord,
  ShiftCode,
  UnitCode,
  UserProfile,
} from './src/shared/types.ts';
import {
  calcAgeYears,
  canAccessRajalModule,
  canAccessRajalPoli,
  canDeleteRajal,
  canEditRajalOperational,
  canManageRajalMaster,
  computeIdentifikasiPatuh,
  computeJamBukaMeta,
  computeRajalPmkpSyncMetrics,
  computeRajalPublicTvPayload,
  computeStatusWtrj,
  computeWtrjMinutes,
  ensureRajalStateUpgraded,
  getWibNowHhmm,
  getWibToday,
  normalizeRajalJenisInsiden,
} from './src/shared/rajal.ts';
import {
  canAccessIbsModule,
  canDeleteIbsOperation,
  canManageIbsMaster,
  canWriteIbsOperations,
  computeIbsPmkpSyncMetrics,
  computeIbsPublicTvPayload,
  enrichIbsOperation,
  extractIbsTargets,
  getIbsWibToday,
  type IbsKamarOk,
  type IbsKendalaRtl,
  type IbsLingkunganSkpLog,
  type IbsOperation,
  type IbsRefItem,
  type IbsReportLog,
  type IbsRoomStatus,
  type IbsSdmRecord,
  type IbsShiftSensus,
  type IbsSignatories,
  type IbsStateBundle,
  type IbsTindakanMaster,
} from './src/shared/ibs.ts';
import {
  canAccessLabModule,
  canDeleteLabOperation,
  canManageLabMaster,
  canWriteLabOperations,
  computeLabPmkpSyncMetrics,
  computeLabPublicTvPayload,
  enrichLabTransaction,
  extractLabTargets,
  formatDurasiText,
  getLabQuarter,
  getLabWibToday,
  hitungDurasiMenitLintasMalam,
  hitungUsiaDanKategori,
  normalizeTime24,
  type LabAuditSkpJenis,
  type LabAuditSkpPetugas,
  type LabCriticalTbakLog,
  type LabNuhaArchiveBundle,
  type LabPmiQcLog,
  type LabRefItem,
  type LabReportLog,
  type LabRujukanKeluar,
  type LabSdmKendalaLog,
  type LabShiftSensus,
  type LabSignatories,
  type LabStateBundle,
  type LabTestMaster,
  type LabTransaction,
  type NuhaImportBatch,
  type NuhaMasterRow,
  type NuhaRikjangRow,
} from './src/shared/lab.ts';
import {
  buildPublicTvSummary,
  calculateLosDays,
  canDeleteRanapEpisode,
  canEditRanapTargets,
  canManageRanapMasters,
  canWriteRanapZone,
  computeRanapAgeGroup,
  DEFAULT_RANAP_REFERENCES,
  DEFAULT_RANAP_SETTINGS,
  diffMinutesWrap,
  evaluateAsesmen24JStatus,
  getCurrentWibTime,
  getQuarterFromIso,
  getTodayWibIso,
  isVisiteTimeCompliant,
  normalizeRanapZone,
  RANAP_ZONE_COORDINATORS,
  RANAP_ZONE_MAP,
} from './src/shared/ranap.ts';
import {
  buildInitialFatmawatiSeed,
  FATMAWATI_KINERJA_DEFS,
  generateFatmawatiSeqId,
  getFatmawatiWibToday,
} from './src/shared/fatmawati.ts';
import {
  calculateAge,
  calculateWaitDuration,
  detectActiveShift,
  evaluateWaitStatus,
  formatIndoDateTime,
  getQuarter,
  normalizeIsoDate,
} from './src/shared/dateUtils.ts';
import { UNIT_MAP } from './src/shared/unitsData.ts';
import {
  createInitialBdrsSeed,
  createInitialIgdSeed,
  createInitialIpiSeed,
  createInitialPmkpSeed,
  createInitialRajalSeed,
  createInitialIbsSeed,
  createInitialLabSeed,
  createInitialLabNuhaSeed,
  createInitialPonekSeed,
  createInitialRanapSeed,
  createInitialRmSeed,
  createInitialSeedState,
  hashPassword,
  IgdStateBundle,
  IpiStateBundle,
  PersistedState,
  RmStateBundle,
  StoredUser,
  verifyPassword,
} from './server/seedData.ts';
import {
  ensureLabStateUpgraded,
  LAB_MASTER_PERDA_253,
  LAB_MASTER_PERDA_VERSION,
} from './src/shared/labSeed.ts';
import {
  canAccessPonekModule,
  canDeletePonek,
  canEditPonekOperational,
  canManagePonekSdmKendala,
  classifyBbl,
  computePonekPmkpSyncMetrics,
  computePonekPublicTvPayload,
  generatePonekSeqId,
  getPonekPeriodeInfo,
  getPonekWibToday,
  getVkActiveStatuses,
  PONEK_KINERJA_DEFS,
  PonekAlatSkpLog,
  PonekAsuhanJenis,
  PonekAsuhanKondisi,
  PonekAsuhanRecord,
  PonekAsuhanStatus,
  PonekBedStatus,
  PonekKinerjaKey,
  PonekSdmKendalaRecord,
  PonekSensusShift,
  PonekStateBundle,
  PonekTrxRecord,
  recomputePonekDerived,
  VkTrxRecord,
} from './src/shared/ponek.ts';
import {
  ensureStandardPonekBedsInIgd,
  hasLegacyPonekVkBeds,
  reconcilePonekAndIgdStates,
  syncDeleteFromIgdToPonek,
  syncDeleteFromPonekToIgd,
  syncIgdPatientToPonek,
  syncPonekRecordToIgd,
} from './src/shared/ponekIgdSync.ts';
import {
  AHRQ_QUESTIONS,
  computeAhrqAnalytics,
  computeIkpRiskGrading,
  evaluatePmkpTarget,
  IkpInvestigationStatus,
  IkpJenis,
  PMKP_GOVERNANCE,
  PMKP_INDICATOR_MAP,
  PMKP_INDICATORS,
  PMKP_UNIT_MAP,
  PmkpAutoMetric,
  PmkpComputedIndicator,
  PmkpCultureSurveyResponse,
  PmkpIkpReport,
  PmkpMonthlyEntry,
  PmkpPdsaDecision,
  PmkpStateBundle,
  PmkpValidationStatus,
  sanitizePmkpChecks,
} from './src/shared/pmkp.ts';
import {
  buildIpiPublicTvPayload,
  calcIpiDaysBetween,
  calcIpiKategoriBbl,
  calcIpiKebutuhanPerawat,
  calcIpiUsia,
  canAccessIpiModule,
  canManageIpiMaster,
  detectIpiReadmission,
  getActiveIpiUnits,
  IPI_UNIT_LABELS,
  normalizeIpiEpisode,
  parseIpiApgarScores,
  toIpiQuarter,
} from './src/shared/ipi.ts';
import {
  buildIgdPublicTvPayload,
  canAccessIgdModule,
  canDeleteIgdPatient,
  canManageIgdMasters,
  canWriteIgd,
  IGD_ZONE_MAP,
} from './src/shared/igd.ts';
import {
  buildLockId,
  canAccessRmModule,
  canDeleteRm,
  canManageRmLocks,
  canWriteRm,
  computeCodingAndCompleteness,
  computeUsiaPasien,
  extractCanonicalBpjsSep,
  extractPeriodYmFromRecord,
  findActiveLockForPeriod,
  formatPeriodYmLabel,
  markIgdToRanapDuplicates,
  normalizeDpjpName,
  normalizeIcdList,
  normalizeInpatientRoom,
  normalizeLockPeriodYm,
  normalizeOutpatientPoli,
  normalizeRmDate,
  normalizeRsRujukan,
  parseTarifNumber,
  RM_LOCK_SCOPES,
} from './src/shared/rmCasemix.ts';
import {
  BDRS_BAG_STATUSES,
  BDRS_DEFAULT_CROSSMATCH_TEMPLATE,
  BDRS_REQUEST_STATUSES,
  BLOOD_GROUPS,
  computeLowStockAlerts,
  daysUntilExpiry,
  generateBagNumbers,
  getComponentVolumeDefault,
  getTodayIsoLocal,
  RHESUS_OPTIONS,
  selectFefoBags,
} from './src/shared/bdrs.ts';
import { computeAnalytics } from './src/shared/analytics.ts';
import {
  detectSlaAnomalies,
  extractRecordFromNote,
  generateExecutiveSummary,
  mapSimrsColumnsWithAi,
  parseSimrsBatchWithAi,
} from './server/ai.ts';
import {
  ALLOWED_SIMRS_MEDIA_MIMES,
  buildDuplicateKey,
  MAX_SIMRS_IMPORT_ROWS,
  MAX_SIMRS_MEDIA_BYTES,
} from './src/shared/simrsImport.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STATE_FILE = path.join(DATA_DIR, 'rsud-state.json');

const SUPABASE_CONFIGURED = Boolean(
  process.env.VITE_SUPABASE_URL?.trim() && process.env.VITE_SUPABASE_ANON_KEY?.trim()
);

// ===================== STATE PERSISTENCE =====================
function loadState(): PersistedState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.records)) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to load state file, regenerating seed:', err);
  }
  const seed = createInitialSeedState();
  saveState(seed);
  return seed;
}

function saveState(next: PersistedState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${STATE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next), 'utf-8');
    fs.renameSync(tmp, STATE_FILE);
  } catch (err) {
    console.error('Failed to persist state:', err);
  }
}

let state: PersistedState = loadState();

// Ensure the 5 Rawat Inap zone coordinator accounts exist in demo mode even when loading an older state file
if (!SUPABASE_CONFIGURED) {
  let added = false;
  for (const preset of RANAP_ZONE_COORDINATORS) {
    if (!state.users.some((u) => u.username.toLowerCase() === preset.username)) {
      const { hash, salt } = hashPassword('ranap2026');
      state.users.push({
        id: `USR-${String(state.users.length + 1).padStart(3, '0')}`,
        username: preset.username,
        namaLengkap: preset.namaLengkap,
        jabatan: preset.jabatan,
        role: 'STAF_UNIT',
        unitCode: 'RI',
        ranapZone: preset.ranapZone,
        statusAktif: true,
        passwordHash: hash,
        passwordSalt: salt,
      });
      added = true;
    }
  }
  if (!state.users.some((u) => u.username.toLowerCase() === 'bidan_ponek')) {
    const { hash, salt } = hashPassword('vk2026');
    state.users.push({
      id: `USR-${String(state.users.length + 1).padStart(3, '0')}`,
      username: 'bidan_ponek',
      namaLengkap: 'Bd. Dewi Lestari, S.Tr.Keb',
      jabatan: 'Bidan Koordinator PONEK',
      role: 'STAF_UNIT',
      unitCode: 'VK',
      ranapZone: null,
      statusAktif: true,
      passwordHash: hash,
      passwordSalt: salt,
    });
    added = true;
  }
  if (added) saveState(state);
}

// In-memory session tokens (never persisted as plaintext client credentials)
interface SessionEntry {
  userId: string;
  createdAt: number;
  expiresAt: number;
}
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const sessions = new Map<string, SessionEntry>();

function toPublicUser(u: StoredUser): UserProfile {
  return {
    id: u.id,
    username: u.username,
    namaLengkap: u.namaLengkap,
    jabatan: u.jabatan,
    nipStr: u.nipStr,
    role: u.role,
    unitCode: u.unitCode,
    ranapZone: u.ranapZone ?? null,
    statusAktif: u.statusAktif,
  };
}

// ===================== REAL-TIME WEBSOCKET HUB =====================
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface AuthedSocket extends WebSocket {
  userId?: string;
  unitCode?: UnitCode | 'ALL';
  role?: RoleCode;
}

function broadcastEvent(
  event: string,
  payload: unknown,
  targetUnit: UnitCode | 'ALL' = 'ALL'
): void {
  const msg = JSON.stringify({ event, payload, timestamp: new Date().toISOString() });
  wss.clients.forEach((client) => {
    const ws = client as AuthedSocket;
    if (ws.readyState !== WebSocket.OPEN) return;
    if (!ws.userId) return; // Only authenticated sockets receive live events
    if (
      targetUnit === 'ALL' ||
      ws.unitCode === 'ALL' ||
      ws.role === 'SUPER_ADMIN' ||
      ws.role === 'MANAJEMEN' ||
      ws.unitCode === targetUnit
    ) {
      ws.send(msg);
    }
  });
}

wss.on('connection', (socket, req) => {
  const ws = socket as AuthedSocket;
  try {
    const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const token = url.searchParams.get('token') || '';
    const session = sessions.get(token);
    if (!session || session.expiresAt < Date.now()) {
      ws.close(4401, 'Unauthorized');
      return;
    }
    const user = state.users.find((u) => u.id === session.userId && u.statusAktif);
    if (!user) {
      ws.close(4401, 'Unauthorized');
      return;
    }
    ws.userId = user.id;
    ws.unitCode = user.unitCode;
    ws.role = user.role;
    ws.send(
      JSON.stringify({
        event: 'connected',
        payload: { userId: user.id, unitCode: user.unitCode, role: user.role },
      })
    );
  } catch {
    ws.close(4400, 'Bad Request');
  }
});

// ===================== HELPERS: AUDIT & NOTIFICATIONS =====================
function pushAudit(
  actor: UserProfile,
  action: AuditLogItem['action'],
  entity: string,
  entityId: string,
  unitCode: UnitCode | 'ALL',
  summary: string,
  oldData: Record<string, unknown> | null,
  newData: Record<string, unknown> | null
): AuditLogItem {
  const item: AuditLogItem = {
    id: `AUD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    timestamp: formatIndoDateTime(new Date().toISOString()),
    action,
    entity,
    entityId,
    unitCode,
    actorUsername: actor.username,
    actorName: actor.namaLengkap,
    actorRole: actor.role,
    summary,
    oldData,
    newData,
  };
  state.auditLogs.unshift(item);
  if (state.auditLogs.length > 500) state.auditLogs.length = 500;
  broadcastEvent('audit:created', item, 'ALL');
  return item;
}

function pushNotification(
  title: string,
  message: string,
  severity: NotificationItem['severity'],
  category: NotificationItem['category'],
  targetUnit: UnitCode | 'ALL',
  actorName: string,
  relatedId?: string
): NotificationItem {
  const item: NotificationItem = {
    id: `NTF-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    createdAt: formatIndoDateTime(new Date().toISOString()),
    title,
    message,
    severity,
    category,
    targetUnit,
    actorName,
    readBy: [],
    relatedId,
  };
  state.notifications.unshift(item);
  if (state.notifications.length > 150) state.notifications.length = 150;
  broadcastEvent('notification:created', item, targetUnit);
  return item;
}

function parsePeriodFilter(query: Record<string, unknown>): PeriodFilter {
  const now = new Date();
  const tipeRaw = String(query.periodeTipe || 'Tahunan');
  const periodeTipe: PeriodFilter['periodeTipe'] =
    tipeRaw === 'Bulanan' || tipeRaw === 'Triwulan' || tipeRaw === 'Kustom' ? tipeRaw : 'Tahunan';
  const twRaw = String(query.triwulan || 'Q1');
  const triwulan: PeriodFilter['triwulan'] =
    twRaw === 'Q2' || twRaw === 'Q3' || twRaw === 'Q4' ? twRaw : 'Q1';
  return {
    periodeTipe,
    tahun: Number(query.tahun) || now.getFullYear(),
    periodeBulan: String(query.periodeBulan || now.toISOString().slice(0, 7)),
    triwulan,
    startDate: String(query.startDate || `${now.toISOString().slice(0, 8)}01`),
    endDate: String(query.endDate || now.toISOString().slice(0, 10)),
  };
}

function canCrossUnit(user: UserProfile): boolean {
  if (user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN' || user.unitCode === 'ALL') return true;
  return Boolean(state.rolePermissions[user.role]?.akses_lintas_unit);
}

function resolveAllowedUnitScope(user: UserProfile, requested?: string): UnitCode | 'ALL' {
  if (!canCrossUnit(user)) {
    return user.unitCode === 'ALL' ? 'RAD' : user.unitCode;
  }
  if (!requested || requested === 'ALL') return 'ALL';
  if (requested in UNIT_MAP) return requested as UnitCode;
  return 'ALL';
}

function nextRecordId(unitCode: UnitCode, isoDate: string): string {
  const year = isoDate.slice(0, 4);
  const prefix = `${unitCode}-${year}-`;
  let maxSeq = 0;
  for (const r of state.records) {
    if (r.id.startsWith(prefix)) {
      const n = parseInt(r.id.slice(prefix.length), 10);
      if (!isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(5, '0')}`;
}

// ===================== MIDDLEWARE =====================
const COMPRESSIBLE_CT_RE =
  /^(?:application\/json|application\/javascript|text\/|image\/svg\+xml|application\/xml)/i;

// Zero-dependency gzip compression for JSON API & text/JS/CSS responses >= 1 KB.
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (
    req.method === 'HEAD' ||
    !acceptEncoding.includes('gzip') ||
    req.headers.upgrade
  ) {
    next();
    return;
  }

  const origJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      return origJson(body);
    }
    const payload = Buffer.from(JSON.stringify(body), 'utf8');
    if (payload.length < 1024) {
      return origJson(body);
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Vary', 'Accept-Encoding');
    zlib.gzip(payload, { level: zlib.constants.Z_BEST_SPEED }, (err, compressed) => {
      if (res.headersSent) return;
      if (err || compressed.length >= payload.length) {
        res.setHeader('Content-Length', String(payload.length));
        res.end(payload);
        return;
      }
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Length', String(compressed.length));
      res.end(compressed);
    });
    return res;
  }) as typeof res.json;

  const origSend = res.send.bind(res);
  res.send = ((body: unknown) => {
    if (
      res.headersSent ||
      res.getHeader('Content-Encoding') ||
      !(typeof body === 'string' || Buffer.isBuffer(body))
    ) {
      return origSend(body as Parameters<typeof origSend>[0]);
    }
    const ct = String(res.getHeader('Content-Type') || '');
    if (ct && !COMPRESSIBLE_CT_RE.test(ct)) {
      return origSend(body as Parameters<typeof origSend>[0]);
    }
    const payload = Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8');
    if (payload.length < 1024) {
      return origSend(body as Parameters<typeof origSend>[0]);
    }
    res.setHeader('Vary', 'Accept-Encoding');
    zlib.gzip(payload, { level: zlib.constants.Z_BEST_SPEED }, (err, compressed) => {
      if (res.headersSent) return;
      if (err || compressed.length >= payload.length) {
        res.setHeader('Content-Length', String(payload.length));
        res.end(payload);
        return;
      }
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Length', String(compressed.length));
      res.end(compressed);
    });
    return res;
  }) as typeof res.send;

  next();
});

// Scoped larger JSON limit solely for multimodal SIMRS document/photo upload
app.use('/api/ai/parse-simrs-batch', express.json({ limit: '16mb' }));
app.use(express.json({ limit: '2mb' }));

interface AuthedRequest extends Request {
  user?: UserProfile;
  token?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Sesi autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    sessions.delete(token);
    res.status(401).json({ error: 'Sesi Anda telah berakhir. Silakan masuk kembali.' });
    return;
  }
  const found = state.users.find((u) => u.id === session.userId && u.statusAktif);
  if (!found) {
    res.status(401).json({ error: 'Akun petugas tidak aktif atau tidak ditemukan.' });
    return;
  }
  req.user = toPublicUser(found);
  req.token = token;
  next();
}

function requireFeature(feat: FeatureKey) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const allowed = state.rolePermissions[user.role]?.[feat];
    if (!allowed) {
      res.status(403).json({
        error: `Akses ditolak: Role ${user.role} tidak memiliki izin untuk fitur "${feat}".`,
      });
      return;
    }
    next();
  };
}

function createSessionForUser(user: StoredUser): string {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, {
    userId: user.id,
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

// ===================== PUBLIC / HEALTH =====================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    supabaseConfigured: SUPABASE_CONFIGURED,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    mode: SUPABASE_CONFIGURED ? 'supabase' : 'demo',
    serverTime: formatIndoDateTime(new Date().toISOString()),
  });
});

// Safe demo accounts directory (never returns passwords or hashes)
app.get('/api/auth/demo-accounts', (_req, res) => {
  if (SUPABASE_CONFIGURED) {
    res.json({ accounts: [], demoEnabled: false });
    return;
  }
  const showcase = state.users
    .filter((u) => u.statusAktif)
    .map((u) => ({
      username: u.username,
      namaLengkap: u.namaLengkap,
      jabatan: u.jabatan,
      role: u.role,
      unitCode: u.unitCode,
      ranapZone: u.ranapZone ?? null,
    }));
  res.json({ accounts: showcase, demoEnabled: true });
});

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '').trim();
  if (!username || !password) {
    res.status(400).json({ error: 'Username dan password wajib diisi.' });
    return;
  }
  const user = state.users.find((u) => u.username.toLowerCase() === username);
  if (!user) {
    res.status(401).json({ error: 'Username atau password tidak sesuai.' });
    return;
  }
  if (!user.statusAktif) {
    res.status(403).json({ error: 'Akun petugas sedang dinonaktifkan.' });
    return;
  }
  const valid = verifyPassword(password, user.passwordSalt, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Username atau password tidak sesuai.' });
    return;
  }
  const token = createSessionForUser(user);
  const pub = toPublicUser(user);
  pushAudit(pub, 'LOGIN', 'auth', pub.id, pub.unitCode, `${pub.namaLengkap} masuk ke sistem (${pub.role})`, null, null);
  saveState(state);
  res.json({
    token,
    user: pub,
    permissions: state.rolePermissions[pub.role],
    mode: SUPABASE_CONFIGURED ? 'supabase' : 'demo',
  });
});

// Quick one-click demo switch (disabled automatically when Supabase is configured)
app.post('/api/auth/demo-login', (req, res) => {
  if (SUPABASE_CONFIGURED) {
    res.status(403).json({ error: 'Login demo dinonaktifkan pada mode Supabase produksi.' });
    return;
  }
  const username = String(req.body?.username || '').trim().toLowerCase();
  const user = state.users.find((u) => u.username.toLowerCase() === username && u.statusAktif);
  if (!user) {
    res.status(404).json({ error: 'Akun demo tidak ditemukan.' });
    return;
  }
  const token = createSessionForUser(user);
  const pub = toPublicUser(user);
  pushAudit(pub, 'LOGIN', 'auth', pub.id, pub.unitCode, `${pub.namaLengkap} masuk melalui Mode Demo (${pub.role})`, null, null);
  saveState(state);
  res.json({
    token,
    user: pub,
    permissions: state.rolePermissions[pub.role],
    mode: 'demo',
  });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.token) sessions.delete(req.token);
  res.json({ ok: true });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const oldPassword = String(req.body?.oldPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 6) {
    res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
    return;
  }
  const target = state.users.find((u) => u.id === user.id);
  if (!target) {
    res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    return;
  }
  if (!verifyPassword(oldPassword, target.passwordSalt, target.passwordHash)) {
    res.status(400).json({ error: 'Password lama tidak sesuai.' });
    return;
  }
  const { hash, salt } = hashPassword(newPassword);
  target.passwordHash = hash;
  target.passwordSalt = salt;
  pushAudit(user, 'UPDATE', 'users', user.id, user.unitCode, 'Mengubah password akun mandiri', null, { passwordUpdated: true });
  saveState(state);
  res.json({ ok: true, message: 'Password berhasil diperbarui.' });
});

app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const target = state.users.find((u) => u.id === user.id);
  if (!target) {
    res.status(404).json({ error: 'Profil pengguna tidak ditemukan.' });
    return;
  }
  const namaLengkap = String(req.body?.namaLengkap || '').trim();
  if (!namaLengkap) {
    res.status(400).json({ error: 'Nama Lengkap wajib diisi.' });
    return;
  }
  const jabatan = String(req.body?.jabatan ?? '').trim();
  const nipStr = String(req.body?.nipStr ?? '').trim() || undefined;

  const oldSnap = toPublicUser(target);
  target.namaLengkap = namaLengkap;
  target.jabatan = jabatan;
  target.nipStr = nipStr;

  const updated = toPublicUser(target);
  pushAudit(
    updated,
    'UPDATE',
    'profiles',
    updated.id,
    updated.unitCode,
    `Memperbarui profil mandiri (${updated.namaLengkap})`,
    oldSnap as unknown as Record<string, unknown>,
    updated as unknown as Record<string, unknown>
  );
  saveState(state);
  res.json({ user: updated });
});

// ===================== BOOTSTRAP =====================
app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const allowAll = canCrossUnit(user);
  const unitScope = resolveAllowedUnitScope(user, String(req.query.unit || ''));
  const filter = parsePeriodFilter(req.query as Record<string, unknown>);

  const visibleRecords = allowAll
    ? state.records
    : state.records.filter((r) => r.unitCode === user.unitCode);

  const visibleReferrals = allowAll
    ? state.referrals
    : state.referrals.filter((r) => r.fromUnit === user.unitCode || r.toUnit === user.unitCode);

  const visibleNotifications = state.notifications.filter(
    (n) => allowAll || n.targetUnit === 'ALL' || n.targetUnit === user.unitCode
  );

  const visibleAuditLogs = state.rolePermissions[user.role]?.audit_log
    ? allowAll
      ? state.auditLogs
      : state.auditLogs.filter((a) => a.unitCode === user.unitCode || a.unitCode === 'ALL')
    : [];

  res.json({
    user,
    permissions: state.rolePermissions[user.role],
    master: state.master,
    targets: state.targets,
    activeShift: detectActiveShift(),
    supabaseConfigured: SUPABASE_CONFIGURED,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    records: visibleRecords,
    referrals: visibleReferrals,
    notifications: visibleNotifications,
    auditLogs: visibleAuditLogs,
    reportLogs: allowAll
      ? state.reportLogs
      : state.reportLogs.filter((l) => l.unitScope === user.unitCode || l.unitScope === 'ALL'),
    analytics: computeAnalytics(state.records, state.targets, unitScope, filter),
  });
});

// ===================== ANALYTICS =====================
app.get('/api/analytics', requireAuth, requireFeature('dashboard'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const unitScope = resolveAllowedUnitScope(user, String(req.query.unit || ''));
  const filter = parsePeriodFilter(req.query as Record<string, unknown>);
  res.json(computeAnalytics(state.records, state.targets, unitScope, filter));
});

// ===================== SERVICE RECORDS CRUD =====================
app.post('/api/records', requireAuth, requireFeature('input_data'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const body = req.body || {};
  const requestedUnit = String(body.unitCode || (user.unitCode === 'ALL' ? 'RAD' : user.unitCode)) as UnitCode;
  if (!(requestedUnit in UNIT_MAP)) {
    res.status(400).json({ error: 'Kode unit tidak valid.' });
    return;
  }
  if (!canCrossUnit(user) && requestedUnit !== user.unitCode) {
    res.status(403).json({ error: 'Anda hanya dapat menginput data pada unit tugas Anda.' });
    return;
  }
  const noRm = String(body.noRm || '').trim();
  const namaPasien = String(body.namaPasien || '').trim();
  const jenisPemeriksaan = String(body.jenisPemeriksaan || '').trim();
  if (!noRm || !namaPasien || !jenisPemeriksaan) {
    res.status(400).json({ error: 'No. RM, Nama Pasien, dan Jenis Pemeriksaan/Tindakan wajib diisi.' });
    return;
  }

  const tanggalMasuk = normalizeIsoDate(String(body.tanggalMasuk || new Date().toISOString().slice(0, 10)));
  const tanggalLahir = normalizeIsoDate(String(body.tanggalLahir || '1985-01-15'));
  const [yStr, mStr] = tanggalMasuk.split('-');
  const tahun = parseInt(yStr, 10) || new Date().getFullYear();
  const bulan = parseInt(mStr, 10) || 1;
  const age = calculateAge(tanggalLahir, tanggalMasuk);

  const isThorax =
    requestedUnit === 'RAD' &&
    (body.isThorax === true || jenisPemeriksaan.toLowerCase().includes('thorax'));
  const statusFilm: ServiceRecord['statusFilm'] =
    body.statusFilm === 'Baik' || body.statusFilm === 'Reject' ? body.statusFilm : 'Tanpa Film (Digital)';
  const jmlFilmTerpakai = statusFilm === 'Tanpa Film (Digital)' ? 0 : Math.max(1, Number(body.jmlFilmTerpakai || 1));
  const jmlFilmDitolak = statusFilm === 'Reject' ? Math.max(1, Number(body.jmlFilmDitolak || 1)) : 0;

  const waktuDaftar = String(body.waktuDaftar || '08:00').slice(0, 5);
  const waktuFotoSelesai = String(body.waktuFotoSelesai || waktuDaftar).slice(0, 5);
  const waktuEkspertise = String(body.waktuEkspertise || '').slice(0, 5);
  const slaMax =
    requestedUnit === 'RAD'
      ? state.targets.thoraxMaxMinutes
      : state.targets.byUnit[requestedUnit]?.slaMaxMinutes ?? UNIT_MAP[requestedUnit].slaMaxMinutes;
  const durasiMenit = calculateWaitDuration(waktuDaftar, waktuEkspertise);
  const statusWaktuTunggu = evaluateWaitStatus(requestedUnit, isThorax, waktuEkspertise, durasiMenit, slaMax);

  const nowWib = formatIndoDateTime(new Date().toISOString());
  const record: ServiceRecord = {
    id: nextRecordId(requestedUnit, tanggalMasuk),
    unitCode: requestedUnit,
    timestampInput: nowWib,
    tanggalMasuk,
    periodeBulan: `${yStr}-${mStr}`,
    periodeTriwulan: getQuarter(bulan),
    tahun,
    sif: body.sif === 'SIF 1' || body.sif === 'SIF 2' || body.sif === 'SIF 3' ? body.sif : detectActiveShift(),
    petugas: String(body.petugas || user.namaLengkap),
    dpjp: String(body.dpjp || state.master.dokterList[0]?.nama || '-'),
    noRm,
    namaPasien,
    asalPasien: String(body.asalPasien || 'IGD'),
    jenisKelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
    tanggalLahir,
    usiaThn: age.thn,
    usiaBln: age.bln,
    usiaHari: age.hari,
    kategoriUsia: age.kategori,
    jenisJaminan: String(body.jenisJaminan || 'BPJS Kesehatan'),
    modalitas: String(body.modalitas || UNIT_MAP[requestedUnit].defaultLocations[0] || '-'),
    jenisPemeriksaan,
    prioritas: body.prioritas === 'Kritis' || body.prioritas === 'Cito' ? body.prioritas : 'Normal',
    isThorax,
    jumlahEkspose: Math.max(1, Number(body.jumlahEkspose || 1)),
    dosisMgy: Math.max(0, Number(body.dosisMgy || 0)),
    statusFilm,
    ukuranFilm: statusFilm === 'Tanpa Film (Digital)' ? 'Tidak Cetak' : String(body.ukuranFilm || '11 x 14'),
    jmlFilmTerpakai,
    jmlFilmDitolak,
    alasanReject: statusFilm === 'Reject' ? String(body.alasanReject || 'Posisi') : '',
    waktuDaftar,
    waktuFotoSelesai,
    waktuEkspertise,
    durasiMenit,
    statusWaktuTunggu,
    catatanKlinis: String(body.catatanKlinis || ''),
    nilaiTambahan: String(body.nilaiTambahan || ''),
    pmkpChecks: sanitizePmkpChecks(body.pmkpChecks),
    referralId: body.referralId ? String(body.referralId) : undefined,
    updatedBy: user.namaLengkap,
    updatedAt: nowWib,
  };

  state.records.unshift(record);
  pushAudit(
    user,
    'INSERT',
    'service_records',
    record.id,
    requestedUnit,
    `Input ${UNIT_MAP[requestedUnit].shortName}: ${record.jenisPemeriksaan} (${record.noRm})`,
    null,
    record as unknown as Record<string, unknown>
  );

  // If linked to a referral, mark referral as Diproses / Selesai
  if (record.referralId) {
    const ref = state.referrals.find((r) => r.id === record.referralId);
    if (ref) {
      const oldStatus = ref.status;
      ref.status = record.waktuEkspertise ? 'Selesai' : 'Diproses';
      ref.recordId = record.id;
      ref.updatedAt = nowWib;
      pushAudit(user, 'UPDATE', 'cross_unit_referrals', ref.id, ref.toUnit, `Tautan rujukan diperbarui ke ${ref.status}`, { status: oldStatus }, { status: ref.status, recordId: record.id });
      broadcastEvent('referral:updated', ref, 'ALL');
    }
  }

  // Trigger real-time notification on critical or reject or slow SLA
  if (record.prioritas === 'Kritis' || record.statusFilm === 'Reject' || record.statusWaktuTunggu === 'Melebihi Standar') {
    const reason =
      record.prioritas === 'Kritis'
        ? 'Kasus Prioritas Kritis'
        : record.statusFilm === 'Reject'
          ? `Film Reject (${record.alasanReject})`
          : `SLA Melebihi Batas (${record.durasiMenit} mnt)`;
    pushNotification(
      `${UNIT_MAP[requestedUnit].shortName} · ${reason}`,
      `${record.jenisPemeriksaan} (${record.noRm}) dicatat oleh ${user.namaLengkap}.`,
      record.prioritas === 'Kritis' ? 'critical' : 'warning',
      record.statusWaktuTunggu === 'Melebihi Standar' ? 'sla' : 'ekspertise',
      requestedUnit,
      user.namaLengkap,
      record.id
    );
  }

  broadcastEvent('record:created', record, requestedUnit);
  saveState(state);
  res.status(201).json({ record });
});

app.post('/api/records/bulk', requireAuth, requireFeature('input_data'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const body = req.body || {};
  const rawItems = Array.isArray(body.records) ? body.records : [];
  const skipDuplicates = body.skipDuplicates !== false;
  const sourceLabel = String(body.sourceLabel || 'Impor SIMRS').trim().slice(0, 80);

  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Tidak ada baris data yang dipilih untuk disimpan.' });
    return;
  }
  if (rawItems.length > MAX_SIMRS_IMPORT_ROWS) {
    res.status(400).json({ error: `Maksimal ${MAX_SIMRS_IMPORT_ROWS} baris per gelombang impor.` });
    return;
  }

  const existingKeys = new Set<string>(
    state.records.map((r) => buildDuplicateKey(r.unitCode, r.tanggalMasuk, r.noRm, r.jenisPemeriksaan))
  );
  const nowWib = formatIndoDateTime(new Date().toISOString());
  const inserted: ServiceRecord[] = [];
  let skippedCount = 0;

  for (const item of rawItems) {
    const requestedUnit = String(item?.unitCode || (user.unitCode === 'ALL' ? 'RAD' : user.unitCode)) as UnitCode;
    if (!(requestedUnit in UNIT_MAP)) {
      skippedCount++;
      continue;
    }
    if (!canCrossUnit(user) && requestedUnit !== user.unitCode) {
      res.status(403).json({ error: 'Anda hanya dapat mengimpor data ke unit tugas Anda.' });
      return;
    }
    const noRm = String(item?.noRm || '').trim();
    const namaPasien = String(item?.namaPasien || '').trim();
    const jenisPemeriksaan = String(item?.jenisPemeriksaan || '').trim();
    if (!noRm || !namaPasien || !jenisPemeriksaan) {
      skippedCount++;
      continue;
    }

    const tanggalMasuk = normalizeIsoDate(String(item?.tanggalMasuk || new Date().toISOString().slice(0, 10)));
    const dupKey = buildDuplicateKey(requestedUnit, tanggalMasuk, noRm, jenisPemeriksaan);
    if (skipDuplicates && existingKeys.has(dupKey)) {
      skippedCount++;
      continue;
    }
    existingKeys.add(dupKey);

    const tanggalLahir = normalizeIsoDate(String(item?.tanggalLahir || '1985-01-15'));
    const [yStr, mStr] = tanggalMasuk.split('-');
    const tahun = parseInt(yStr, 10) || new Date().getFullYear();
    const bulan = parseInt(mStr, 10) || 1;
    const age = calculateAge(tanggalLahir, tanggalMasuk);

    const isThorax =
      requestedUnit === 'RAD' &&
      (item?.isThorax === true || jenisPemeriksaan.toLowerCase().includes('thorax'));
    const statusFilm: ServiceRecord['statusFilm'] =
      item?.statusFilm === 'Baik' || item?.statusFilm === 'Reject' ? item.statusFilm : 'Tanpa Film (Digital)';
    const jmlFilmTerpakai = statusFilm === 'Tanpa Film (Digital)' ? 0 : Math.max(1, Number(item?.jmlFilmTerpakai || 1));
    const jmlFilmDitolak = statusFilm === 'Reject' ? Math.max(1, Number(item?.jmlFilmDitolak || 1)) : 0;

    const waktuDaftar = String(item?.waktuDaftar || '08:00').slice(0, 5);
    const waktuFotoSelesai = String(item?.waktuFotoSelesai || waktuDaftar).slice(0, 5);
    const waktuEkspertise = String(item?.waktuEkspertise || '').slice(0, 5);
    const slaMax =
      requestedUnit === 'RAD'
        ? state.targets.thoraxMaxMinutes
        : state.targets.byUnit[requestedUnit]?.slaMaxMinutes ?? UNIT_MAP[requestedUnit].slaMaxMinutes;
    const durasiMenit = calculateWaitDuration(waktuDaftar, waktuEkspertise);
    const statusWaktuTunggu = evaluateWaitStatus(requestedUnit, isThorax, waktuEkspertise, durasiMenit, slaMax);

    const record: ServiceRecord = {
      id: nextRecordId(requestedUnit, tanggalMasuk),
      unitCode: requestedUnit,
      timestampInput: nowWib,
      tanggalMasuk,
      periodeBulan: `${yStr}-${mStr}`,
      periodeTriwulan: getQuarter(bulan),
      tahun,
      sif: item?.sif === 'SIF 1' || item?.sif === 'SIF 2' || item?.sif === 'SIF 3' ? item.sif : detectActiveShift(),
      petugas: String(item?.petugas || user.namaLengkap),
      dpjp: String(item?.dpjp || state.master.dokterList[0]?.nama || '-'),
      noRm,
      namaPasien,
      asalPasien: String(item?.asalPasien || 'IGD'),
      jenisKelamin: item?.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
      tanggalLahir,
      usiaThn: age.thn,
      usiaBln: age.bln,
      usiaHari: age.hari,
      kategoriUsia: age.kategori,
      jenisJaminan: String(item?.jenisJaminan || 'BPJS Kesehatan'),
      modalitas: String(item?.modalitas || UNIT_MAP[requestedUnit].defaultLocations[0] || '-'),
      jenisPemeriksaan,
      prioritas: item?.prioritas === 'Kritis' || item?.prioritas === 'Cito' ? item.prioritas : 'Normal',
      isThorax,
      jumlahEkspose: Math.max(1, Number(item?.jumlahEkspose || 1)),
      dosisMgy: Math.max(0, Number(item?.dosisMgy || 0)),
      statusFilm,
      ukuranFilm: statusFilm === 'Tanpa Film (Digital)' ? 'Tidak Cetak' : String(item?.ukuranFilm || '11 x 14'),
      jmlFilmTerpakai,
      jmlFilmDitolak,
      alasanReject: statusFilm === 'Reject' ? String(item?.alasanReject || 'Posisi') : '',
      waktuDaftar,
      waktuFotoSelesai,
      waktuEkspertise,
      durasiMenit,
      statusWaktuTunggu,
      catatanKlinis: String(item?.catatanKlinis || ''),
      nilaiTambahan: String(item?.nilaiTambahan || ''),
      updatedBy: user.namaLengkap,
      updatedAt: nowWib,
    };

    state.records.unshift(record);
    inserted.push(record);
  }

  const targetUnitSummary: UnitCode | 'ALL' =
    inserted.length > 0 ? inserted[0].unitCode : user.unitCode;
  if (inserted.length > 0) {
    pushAudit(
      user,
      'INSERT',
      'service_records',
      `BULK-${Date.now().toString(36).toUpperCase()}`,
      targetUnitSummary,
      `Impor massal SIMRS (${sourceLabel}): ${inserted.length} data disimpan, ${skippedCount} dilewati`,
      null,
      { sourceLabel, insertedCount: inserted.length, skippedCount }
    );
    const criticalCount = inserted.filter((r) => r.prioritas === 'Kritis').length;
    pushNotification(
      `Impor SIMRS Selesai (${inserted.length} Data)`,
      `${user.namaLengkap} mengimpor ${inserted.length} transaksi dari ${sourceLabel}${skippedCount > 0 ? `, ${skippedCount} duplikat dilewati` : ''}${criticalCount > 0 ? ` (${criticalCount} kasus Kritis)` : ''}.`,
      criticalCount > 0 ? 'warning' : 'success',
      'ekspertise',
      targetUnitSummary,
      user.namaLengkap
    );
    broadcastEvent('records:bulk_created', { records: inserted, unitCode: targetUnitSummary }, targetUnitSummary);
    saveState(state);
  }

  res.status(201).json({
    inserted,
    insertedCount: inserted.length,
    skippedCount,
    message:
      inserted.length > 0
        ? `${inserted.length} data berhasil disimpan${skippedCount > 0 ? `, ${skippedCount} duplikat/tidak lengkap dilewati` : ''}.`
        : `Tidak ada data baru yang disimpan (${skippedCount} duplikat/tidak lengkap dilewati).`,
  });
});

app.put('/api/records/:id', requireAuth, requireFeature('edit_data'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const id = req.params.id;
  const idx = state.records.findIndex((r) => r.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Data transaksi tidak ditemukan.' });
    return;
  }
  const existing = state.records[idx];
  if (!canCrossUnit(user) && existing.unitCode !== user.unitCode) {
    res.status(403).json({ error: 'Anda tidak memiliki akses mengubah data unit lain.' });
    return;
  }

  const body = req.body || {};
  const oldSnapshot = structuredClone(existing) as unknown as Record<string, unknown>;
  const tanggalMasuk = normalizeIsoDate(String(body.tanggalMasuk || existing.tanggalMasuk));
  const tanggalLahir = normalizeIsoDate(String(body.tanggalLahir || existing.tanggalLahir));
  const [yStr, mStr] = tanggalMasuk.split('-');
  const age = calculateAge(tanggalLahir, tanggalMasuk);

  const jenisPemeriksaan = String(body.jenisPemeriksaan || existing.jenisPemeriksaan).trim();
  const isThorax =
    existing.unitCode === 'RAD' &&
    (body.isThorax !== undefined ? Boolean(body.isThorax) : jenisPemeriksaan.toLowerCase().includes('thorax'));
  const statusFilm: ServiceRecord['statusFilm'] =
    body.statusFilm === 'Baik' || body.statusFilm === 'Reject' || body.statusFilm === 'Tanpa Film (Digital)'
      ? body.statusFilm
      : existing.statusFilm;
  const waktuDaftar = String(body.waktuDaftar ?? existing.waktuDaftar).slice(0, 5);
  const waktuFotoSelesai = String(body.waktuFotoSelesai ?? existing.waktuFotoSelesai).slice(0, 5);
  const waktuEkspertise = String(body.waktuEkspertise ?? existing.waktuEkspertise).slice(0, 5);
  const slaMax =
    existing.unitCode === 'RAD'
      ? state.targets.thoraxMaxMinutes
      : state.targets.byUnit[existing.unitCode]?.slaMaxMinutes ?? UNIT_MAP[existing.unitCode].slaMaxMinutes;
  const durasiMenit = calculateWaitDuration(waktuDaftar, waktuEkspertise);
  const statusWaktuTunggu = evaluateWaitStatus(existing.unitCode, isThorax, waktuEkspertise, durasiMenit, slaMax);

  const updated: ServiceRecord = {
    ...existing,
    tanggalMasuk,
    periodeBulan: `${yStr}-${mStr}`,
    periodeTriwulan: getQuarter(parseInt(mStr, 10) || 1),
    tahun: parseInt(yStr, 10) || existing.tahun,
    sif: body.sif || existing.sif,
    petugas: String(body.petugas || existing.petugas),
    dpjp: String(body.dpjp || existing.dpjp),
    noRm: String(body.noRm || existing.noRm).trim(),
    namaPasien: String(body.namaPasien || existing.namaPasien).trim(),
    asalPasien: String(body.asalPasien || existing.asalPasien),
    jenisKelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : body.jenisKelamin === 'Laki-laki' ? 'Laki-laki' : existing.jenisKelamin,
    tanggalLahir,
    usiaThn: age.thn,
    usiaBln: age.bln,
    usiaHari: age.hari,
    kategoriUsia: age.kategori,
    jenisJaminan: String(body.jenisJaminan || existing.jenisJaminan),
    modalitas: String(body.modalitas || existing.modalitas),
    jenisPemeriksaan,
    prioritas: body.prioritas === 'Kritis' || body.prioritas === 'Cito' || body.prioritas === 'Normal' ? body.prioritas : existing.prioritas,
    isThorax,
    jumlahEkspose: Math.max(1, Number(body.jumlahEkspose ?? existing.jumlahEkspose)),
    dosisMgy: Math.max(0, Number(body.dosisMgy ?? existing.dosisMgy)),
    statusFilm,
    ukuranFilm: statusFilm === 'Tanpa Film (Digital)' ? 'Tidak Cetak' : String(body.ukuranFilm || existing.ukuranFilm || '11 x 14'),
    jmlFilmTerpakai: statusFilm === 'Tanpa Film (Digital)' ? 0 : Math.max(1, Number(body.jmlFilmTerpakai ?? 1)),
    jmlFilmDitolak: statusFilm === 'Reject' ? Math.max(1, Number(body.jmlFilmDitolak ?? 1)) : 0,
    alasanReject: statusFilm === 'Reject' ? String(body.alasanReject || existing.alasanReject || 'Posisi') : '',
    waktuDaftar,
    waktuFotoSelesai,
    waktuEkspertise,
    durasiMenit,
    statusWaktuTunggu,
    catatanKlinis: String(body.catatanKlinis ?? existing.catatanKlinis ?? ''),
    nilaiTambahan: String(body.nilaiTambahan ?? existing.nilaiTambahan ?? ''),
    pmkpChecks: body.pmkpChecks !== undefined ? sanitizePmkpChecks(body.pmkpChecks) : existing.pmkpChecks,
    updatedBy: user.namaLengkap,
    updatedAt: formatIndoDateTime(new Date().toISOString()),
  };

  state.records[idx] = updated;
  pushAudit(
    user,
    'UPDATE',
    'service_records',
    id,
    existing.unitCode,
    `Memperbarui data ${UNIT_MAP[existing.unitCode].shortName}: ${updated.jenisPemeriksaan} (${updated.noRm})`,
    oldSnapshot,
    updated as unknown as Record<string, unknown>
  );
  broadcastEvent('record:updated', updated, existing.unitCode);
  saveState(state);
  res.json({ record: updated });
});

app.patch('/api/records/:id/verify', requireAuth, requireFeature('verifikasi_hasil'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const id = req.params.id;
  const idx = state.records.findIndex((r) => r.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    return;
  }
  const existing = state.records[idx];
  if (!canCrossUnit(user) && existing.unitCode !== user.unitCode) {
    res.status(403).json({ error: 'Anda tidak memiliki akses memverifikasi data unit lain.' });
    return;
  }
  const waktuEkspertise = String(req.body?.waktuEkspertise || '').slice(0, 5);
  if (!/^\d{2}:\d{2}$/.test(waktuEkspertise)) {
    res.status(400).json({ error: 'Waktu ekspertise/verifikasi harus berformat HH:MM (24 jam WIB).' });
    return;
  }
  const oldSnapshot = {
    waktuEkspertise: existing.waktuEkspertise,
    durasiMenit: existing.durasiMenit,
    statusWaktuTunggu: existing.statusWaktuTunggu,
  };
  const slaMax =
    existing.unitCode === 'RAD'
      ? state.targets.thoraxMaxMinutes
      : state.targets.byUnit[existing.unitCode]?.slaMaxMinutes ?? UNIT_MAP[existing.unitCode].slaMaxMinutes;
  const durasiMenit = calculateWaitDuration(existing.waktuDaftar, waktuEkspertise);
  const statusWaktuTunggu = evaluateWaitStatus(existing.unitCode, existing.isThorax, waktuEkspertise, durasiMenit, slaMax);

  existing.waktuEkspertise = waktuEkspertise;
  existing.durasiMenit = durasiMenit;
  existing.statusWaktuTunggu = statusWaktuTunggu;
  if (req.body?.nilaiTambahan !== undefined) {
    existing.nilaiTambahan = String(req.body.nilaiTambahan);
  }
  existing.updatedBy = user.namaLengkap;
  existing.updatedAt = formatIndoDateTime(new Date().toISOString());

  pushAudit(
    user,
    'UPDATE',
    'service_records',
    id,
    existing.unitCode,
    `Verifikasi 2-tahap ${existing.unitCode === 'RAD' ? 'ekspertise' : 'hasil'}: ${waktuEkspertise} WIB (${durasiMenit} mnt, ${statusWaktuTunggu})`,
    oldSnapshot,
    { waktuEkspertise, durasiMenit, statusWaktuTunggu }
  );

  if (existing.referralId) {
    const ref = state.referrals.find((r) => r.id === existing.referralId);
    if (ref && ref.status !== 'Selesai') {
      ref.status = 'Selesai';
      ref.updatedAt = existing.updatedAt;
      broadcastEvent('referral:updated', ref, 'ALL');
      pushNotification(
        `Hasil Rujukan Selesai (${UNIT_MAP[existing.unitCode].shortName})`,
        `${existing.jenisPemeriksaan} untuk ${ref.noRm} telah diverifikasi (${durasiMenit} mnt).`,
        statusWaktuTunggu === 'Melebihi Standar' ? 'warning' : 'success',
        'ekspertise',
        ref.fromUnit,
        user.namaLengkap,
        ref.id
      );
    }
  } else if (statusWaktuTunggu === 'Melebihi Standar') {
    pushNotification(
      `Alert SLA ${UNIT_MAP[existing.unitCode].shortName}`,
      `${existing.jenisPemeriksaan} (${existing.noRm}) selesai dalam ${durasiMenit} mnt (melebihi target ${slaMax} mnt).`,
      'warning',
      'sla',
      existing.unitCode,
      user.namaLengkap,
      existing.id
    );
  }

  broadcastEvent('record:updated', existing, existing.unitCode);
  saveState(state);
  res.json({ record: existing });
});

app.delete('/api/records/:id', requireAuth, requireFeature('hapus_data'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const id = req.params.id;
  const idx = state.records.findIndex((r) => r.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    return;
  }
  const existing = state.records[idx];
  if (!canCrossUnit(user) && existing.unitCode !== user.unitCode) {
    res.status(403).json({ error: 'Anda tidak memiliki akses menghapus data unit lain.' });
    return;
  }
  state.records.splice(idx, 1);
  pushAudit(
    user,
    'DELETE',
    'service_records',
    id,
    existing.unitCode,
    `Menghapus data ${UNIT_MAP[existing.unitCode].shortName}: ${existing.jenisPemeriksaan} (${existing.noRm})`,
    existing as unknown as Record<string, unknown>,
    null
  );
  broadcastEvent('record:deleted', { id, unitCode: existing.unitCode }, existing.unitCode);
  saveState(state);
  res.json({ ok: true, id });
});

// ===================== CROSS-UNIT REFERRALS =====================
app.post('/api/referrals', requireAuth, requireFeature('integrasi_rujukan'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const body = req.body || {};
  const fromUnit = (canCrossUnit(user) ? String(body.fromUnit || 'IGD') : user.unitCode) as UnitCode;
  const toUnit = String(body.toUnit || 'RAD') as UnitCode;
  if (!(fromUnit in UNIT_MAP) || !(toUnit in UNIT_MAP)) {
    res.status(400).json({ error: 'Unit asal atau tujuan tidak valid.' });
    return;
  }
  const noRm = String(body.noRm || '').trim();
  const namaPasien = String(body.namaPasien || '').trim();
  const tindakanDiminta = String(body.tindakanDiminta || '').trim();
  if (!noRm || !namaPasien || !tindakanDiminta) {
    res.status(400).json({ error: 'No. RM, Nama Pasien, dan Tindakan Diminta wajib diisi.' });
    return;
  }
  const nowWib = formatIndoDateTime(new Date().toISOString());
  const item: CrossUnitReferral = {
    id: `RJK-${new Date().getFullYear()}-${String(state.referrals.length + 1).padStart(4, '0')}`,
    createdAt: nowWib,
    fromUnit,
    toUnit,
    noRm,
    namaPasien,
    dpjp: String(body.dpjp || state.master.dokterList[0]?.nama || '-'),
    prioritas: body.prioritas === 'Kritis' || body.prioritas === 'Cito' ? body.prioritas : 'Normal',
    tindakanDiminta,
    catatanKlinis: String(body.catatanKlinis || ''),
    status: 'Menunggu',
    createdBy: user.namaLengkap,
    updatedAt: nowWib,
  };
  state.referrals.unshift(item);
  pushAudit(user, 'INSERT', 'cross_unit_referrals', item.id, fromUnit, `Rujukan ${fromUnit} → ${toUnit}: ${tindakanDiminta} (${noRm})`, null, item as unknown as Record<string, unknown>);
  pushNotification(
    `Rujukan ${item.prioritas}: ${UNIT_MAP[fromUnit].shortName} → ${UNIT_MAP[toUnit].shortName}`,
    `${tindakanDiminta} (${noRm}) · ${item.catatanKlinis || 'Segera proses pada antrean unit.'}`,
    item.prioritas === 'Kritis' ? 'critical' : item.prioritas === 'Cito' ? 'warning' : 'info',
    'rujukan',
    toUnit,
    user.namaLengkap,
    item.id
  );
  broadcastEvent('referral:created', item, 'ALL');
  saveState(state);
  res.status(201).json({ referral: item });
});

app.patch('/api/referrals/:id/status', requireAuth, requireFeature('integrasi_rujukan'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const item = state.referrals.find((r) => r.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Rujukan tidak ditemukan.' });
    return;
  }
  if (!canCrossUnit(user) && item.toUnit !== user.unitCode && item.fromUnit !== user.unitCode) {
    res.status(403).json({ error: 'Akses ditolak untuk rujukan lintas unit ini.' });
    return;
  }
  const nextStatus = req.body?.status;
  if (nextStatus !== 'Menunggu' && nextStatus !== 'Diproses' && nextStatus !== 'Selesai') {
    res.status(400).json({ error: 'Status rujukan tidak valid.' });
    return;
  }
  const oldStatus = item.status;
  item.status = nextStatus;
  item.updatedAt = formatIndoDateTime(new Date().toISOString());
  pushAudit(user, 'UPDATE', 'cross_unit_referrals', item.id, item.toUnit, `Status rujukan ${item.id}: ${oldStatus} → ${nextStatus}`, { status: oldStatus }, { status: nextStatus });
  if (nextStatus === 'Selesai') {
    pushNotification(
      `Rujukan Selesai: ${UNIT_MAP[item.toUnit].shortName}`,
      `${item.tindakanDiminta} untuk ${item.noRm} telah ditandai selesai.`,
      'success',
      'rujukan',
      item.fromUnit,
      user.namaLengkap,
      item.id
    );
  }
  broadcastEvent('referral:updated', item, 'ALL');
  saveState(state);
  res.json({ referral: item });
});

// ===================== NOTIFICATIONS =====================
app.post('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const n = state.notifications.find((item) => item.id === req.params.id);
  if (n && !n.readBy.includes(user.id)) {
    n.readBy.push(user.id);
    saveState(state);
  }
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  state.notifications.forEach((n) => {
    if (!n.readBy.includes(user.id)) n.readBy.push(user.id);
  });
  saveState(state);
  res.json({ ok: true });
});

// ===================== MASTER DATA & TARGETS =====================
app.post('/api/masters/:kind', requireAuth, requireFeature('master_data'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const kind = req.params.kind;
  const b = req.body || {};

  if (kind === 'doctor') {
    const nama = String(b.nama || '').trim();
    if (!nama) { res.status(400).json({ error: 'Nama dokter wajib diisi.' }); return; }
    if (b.id) {
      const idx = state.master.dokterList.findIndex((d) => d.id === b.id);
      if (idx !== -1) {
        const old = structuredClone(state.master.dokterList[idx]);
        state.master.dokterList[idx] = { ...old, ...b, nama };
        pushAudit(user, 'UPDATE', 'master_dokter', String(b.id), 'ALL', `Memperbarui dokter DPJP: ${nama}`, old as unknown as Record<string, unknown>, state.master.dokterList[idx] as unknown as Record<string, unknown>);
      }
    } else {
      const newDoc = {
        id: `DOK-${String(state.master.dokterList.length + 1).padStart(3, '0')}`,
        nama,
        nipSip: String(b.nipSip || ''),
        spesialisasi: String(b.spesialisasi || 'SMF Radiologi'),
        kontak: String(b.kontak || ''),
        jadwal: String(b.jadwal || 'On-Call Konsulen 24 Jam'),
        statusAktif: true,
      };
      state.master.dokterList.push(newDoc);
      pushAudit(user, 'INSERT', 'master_dokter', newDoc.id, 'ALL', `Menambahkan dokter DPJP: ${nama}`, null, newDoc as unknown as Record<string, unknown>);
    }
  } else if (kind === 'staff') {
    const nama = String(b.nama || '').trim();
    const unitCode = (String(b.unitCode || 'RAD') in UNIT_MAP ? String(b.unitCode || 'RAD') : 'RAD') as UnitCode;
    if (!nama) { res.status(400).json({ error: 'Nama petugas wajib diisi.' }); return; }
    if (b.id) {
      const idx = state.master.staffList.findIndex((s) => s.id === b.id);
      if (idx !== -1) {
        const old = structuredClone(state.master.staffList[idx]);
        state.master.staffList[idx] = { ...old, ...b, nama, unitCode };
        pushAudit(user, 'UPDATE', 'master_staff', String(b.id), unitCode, `Memperbarui petugas: ${nama}`, old as unknown as Record<string, unknown>, state.master.staffList[idx] as unknown as Record<string, unknown>);
      }
    } else {
      const newStf = {
        id: `${unitCode}-${String(state.master.staffList.filter((s) => s.unitCode === unitCode).length + 1).padStart(3, '0')}`,
        nama,
        nipStr: String(b.nipStr || ''),
        jabatan: String(b.jabatan || 'Petugas Pelaksana'),
        unitCode,
        kontak: String(b.kontak || ''),
        jadwal: String(b.jadwal || 'Rotasi SIF 1-3'),
        statusAktif: true,
      };
      state.master.staffList.push(newStf);
      pushAudit(user, 'INSERT', 'master_staff', newStf.id, unitCode, `Menambahkan petugas ${unitCode}: ${nama}`, null, newStf as unknown as Record<string, unknown>);
    }
  } else if (kind === 'exam') {
    const nama = String(b.nama || '').trim();
    const unitCode = (String(b.unitCode || 'RAD') in UNIT_MAP ? String(b.unitCode || 'RAD') : 'RAD') as UnitCode;
    if (!nama) { res.status(400).json({ error: 'Nama tindakan/pemeriksaan wajib diisi.' }); return; }
    if (b.kode) {
      const idx = state.master.pemeriksaan.findIndex((e) => e.kode === b.kode);
      if (idx !== -1) {
        const old = structuredClone(state.master.pemeriksaan[idx]);
        state.master.pemeriksaan[idx] = { ...old, nama, modalitas: String(b.modalitas || old.modalitas), isThorax: Boolean(b.isThorax), unitCode };
        pushAudit(user, 'UPDATE', 'master_pemeriksaan', String(b.kode), unitCode, `Memperbarui tindakan: ${nama}`, old as unknown as Record<string, unknown>, state.master.pemeriksaan[idx] as unknown as Record<string, unknown>);
      }
    } else {
      const newExam = {
        kode: `${unitCode}-${String(state.master.pemeriksaan.filter((e) => e.unitCode === unitCode).length + 1).padStart(3, '0')}`,
        nama,
        modalitas: String(b.modalitas || UNIT_MAP[unitCode].defaultLocations[0] || '-'),
        isThorax: Boolean(b.isThorax),
        unitCode,
        statusAktif: true,
      };
      state.master.pemeriksaan.push(newExam);
      pushAudit(user, 'INSERT', 'master_pemeriksaan', newExam.kode, unitCode, `Menambahkan tindakan ${unitCode}: ${nama}`, null, newExam as unknown as Record<string, unknown>);
    }
  } else if (kind === 'modality') {
    const nama = String(b.nama || '').trim();
    if (!nama) { res.status(400).json({ error: 'Nama modalitas wajib diisi.' }); return; }
    const unitCode = (String(b.unitCode || 'RAD') in UNIT_MAP ? String(b.unitCode || 'RAD') : 'RAD') as UnitCode;
    if (b.kode) {
      const idx = state.master.modalitasList.findIndex((m) => m.kode === b.kode);
      if (idx !== -1) {
        const old = structuredClone(state.master.modalitasList[idx]);
        state.master.modalitasList[idx] = { ...old, nama, ruangan: String(b.ruangan || old.ruangan), unitCode };
        pushAudit(user, 'UPDATE', 'master_modalitas', String(b.kode), unitCode, `Memperbarui modalitas: ${nama}`, old as unknown as Record<string, unknown>, state.master.modalitasList[idx] as unknown as Record<string, unknown>);
      }
    } else {
      const newMod = {
        kode: `MOD-${String(state.master.modalitasList.length + 1).padStart(2, '0')}`,
        nama,
        ruangan: String(b.ruangan || 'Instalasi Radiologi'),
        unitCode,
        statusAktif: true,
      };
      state.master.modalitasList.push(newMod);
      pushAudit(user, 'INSERT', 'master_modalitas', newMod.kode, unitCode, `Menambahkan modalitas: ${nama}`, null, newMod as unknown as Record<string, unknown>);
    }
  } else {
    res.status(400).json({ error: 'Kategori master tidak dikenal.' });
    return;
  }

  broadcastEvent('master:updated', state.master, 'ALL');
  saveState(state);
  res.json({ master: state.master });
});

app.delete('/api/masters/:kind/:id', requireAuth, requireFeature('master_data'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const { kind, id } = req.params;
  if (kind === 'doctor') {
    const found = state.master.dokterList.find((d) => d.id === id);
    if (found) {
      state.master.dokterList = state.master.dokterList.filter((d) => d.id !== id);
      pushAudit(user, 'DELETE', 'master_dokter', id, 'ALL', `Menghapus dokter DPJP: ${found.nama}`, found as unknown as Record<string, unknown>, null);
    }
  } else if (kind === 'staff') {
    const found = state.master.staffList.find((s) => s.id === id);
    if (found) {
      state.master.staffList = state.master.staffList.filter((s) => s.id !== id);
      pushAudit(user, 'DELETE', 'master_staff', id, found.unitCode, `Menghapus petugas: ${found.nama}`, found as unknown as Record<string, unknown>, null);
    }
  } else if (kind === 'exam') {
    const found = state.master.pemeriksaan.find((e) => e.kode === id);
    if (found) {
      state.master.pemeriksaan = state.master.pemeriksaan.filter((e) => e.kode !== id);
      pushAudit(user, 'DELETE', 'master_pemeriksaan', id, found.unitCode, `Menghapus tindakan: ${found.nama}`, found as unknown as Record<string, unknown>, null);
    }
  } else if (kind === 'modality') {
    const found = state.master.modalitasList.find((m) => m.kode === id);
    if (found) {
      state.master.modalitasList = state.master.modalitasList.filter((m) => m.kode !== id);
      pushAudit(user, 'DELETE', 'master_modalitas', id, found.unitCode, `Menghapus modalitas: ${found.nama}`, found as unknown as Record<string, unknown>, null);
    }
  }
  broadcastEvent('master:updated', state.master, 'ALL');
  saveState(state);
  res.json({ master: state.master });
});

app.put('/api/targets', requireAuth, requireFeature('master_data'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const old = structuredClone(state.targets);
  const b = req.body || {};
  if (b.thoraxMaxMinutes !== undefined) state.targets.thoraxMaxMinutes = Math.max(15, Number(b.thoraxMaxMinutes));
  if (b.thoraxTargetPercent !== undefined) state.targets.thoraxTargetPercent = Math.min(100, Math.max(1, Number(b.thoraxTargetPercent)));
  if (b.rejectMaxPercent !== undefined) state.targets.rejectMaxPercent = Math.min(20, Math.max(0.1, Number(b.rejectMaxPercent)));
  if (b.unitCode && b.unitCode in UNIT_MAP) {
    state.targets.byUnit[b.unitCode] = {
      slaMaxMinutes: Math.max(5, Number(b.slaMaxMinutes || UNIT_MAP[b.unitCode as UnitCode].slaMaxMinutes)),
      targetPercent: Math.min(100, Math.max(1, Number(b.targetPercent || 85))),
      secondaryTargetPercent: Number(b.secondaryTargetPercent ?? 90),
    };
  }
  pushAudit(user, 'UPDATE', 'quality_targets', 'TARGETS', 'ALL', 'Memperbarui parameter target mutu / SLA', old as unknown as Record<string, unknown>, state.targets as unknown as Record<string, unknown>);
  saveState(state);
  res.json({ targets: state.targets });
});

// ===================== USER & RBAC MANAGEMENT =====================
app.get('/api/users-rbac', requireAuth, requireFeature('manajemen_user_role'), (_req, res) => {
  res.json({
    users: state.users.map(toPublicUser),
    rolePermissions: state.rolePermissions,
  });
});

app.post('/api/users', requireAuth, requireFeature('manajemen_user_role'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const b = req.body || {};
  const username = String(b.username || '').trim().toLowerCase();
  const namaLengkap = String(b.namaLengkap || '').trim();
  const validRoles: RoleCode[] = ['SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI', 'KEPALA_UNIT', 'MOD', 'STAF_UNIT'];
  const role: RoleCode = validRoles.includes(b.role as RoleCode) ? (b.role as RoleCode) : 'STAF_UNIT';
  const unitCode: UnitCode | 'ALL' =
    role === 'SUPER_ADMIN' || role === 'MANAJEMEN' || role === 'MOD'
      ? 'ALL'
      : ((String(b.unitCode || 'RAD') as UnitCode) in UNIT_MAP ? (String(b.unitCode || 'RAD') as UnitCode) : 'RAD');
  const ranapZone = unitCode === 'RI' && role === 'STAF_UNIT' ? normalizeRanapZone(b.ranapZone) : null;
  const rajalPoliScope =
    unitCode === 'RJ' && Array.isArray(b.rajalPoliScope)
      ? (b.rajalPoliScope as unknown[]).map((s) => String(s).trim()).filter(Boolean)
      : null;
  if (!username || !namaLengkap) {
    res.status(400).json({ error: 'Username dan Nama Lengkap wajib diisi.' });
    return;
  }

  const existing = state.users.find((u) => u.username.toLowerCase() === username);
  if (existing) {
    const old = toPublicUser(existing);
    existing.namaLengkap = namaLengkap;
    existing.jabatan = String(b.jabatan || existing.jabatan);
    if (b.nipStr !== undefined) existing.nipStr = String(b.nipStr || '').trim() || undefined;
    existing.role = role;
    existing.unitCode = unitCode;
    existing.ranapZone = ranapZone;
    existing.rajalPoliScope = rajalPoliScope;
    existing.statusAktif = b.statusAktif !== false;
    if (b.password && String(b.password).length >= 6) {
      const { hash, salt } = hashPassword(String(b.password));
      existing.passwordHash = hash;
      existing.passwordSalt = salt;
    }
    pushAudit(actor, 'UPDATE', 'users', existing.id, unitCode, `Memperbarui akun petugas: ${username} (${role})`, old as unknown as Record<string, unknown>, toPublicUser(existing) as unknown as Record<string, unknown>);
  } else {
    const rawPass = String(b.password || '');
    if (rawPass.length < 6) {
      res.status(400).json({ error: 'Password awal akun baru minimal 6 karakter.' });
      return;
    }
    const { hash, salt } = hashPassword(rawPass);
    const created: StoredUser = {
      id: `USR-${String(state.users.length + 1).padStart(3, '0')}`,
      username,
      namaLengkap,
      jabatan: String(b.jabatan || 'Staf Unit'),
      nipStr: String(b.nipStr || '').trim() || undefined,
      role,
      unitCode,
      ranapZone,
      statusAktif: true,
      passwordHash: hash,
      passwordSalt: salt,
    };
    state.users.push(created);
    pushAudit(actor, 'INSERT', 'users', created.id, unitCode, `Menambahkan akun petugas baru: ${username} (${role})`, null, toPublicUser(created) as unknown as Record<string, unknown>);
  }
  saveState(state);
  res.json({ users: state.users.map(toPublicUser), rolePermissions: state.rolePermissions });
});

app.put('/api/users/:username', requireAuth, requireFeature('manajemen_user_role'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const targetUsername = decodeURIComponent(req.params.username).trim().toLowerCase();
  const existing = state.users.find((u) => u.username.toLowerCase() === targetUsername);
  if (!existing) {
    res.status(404).json({ error: 'Akun petugas tidak ditemukan.' });
    return;
  }
  const b = req.body || {};
  const namaLengkap = String(b.namaLengkap || '').trim();
  if (!namaLengkap) {
    res.status(400).json({ error: 'Nama Lengkap wajib diisi.' });
    return;
  }
  const validRoles: RoleCode[] = ['SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI', 'KEPALA_UNIT', 'MOD', 'STAF_UNIT'];
  const role: RoleCode = validRoles.includes(b.role as RoleCode) ? (b.role as RoleCode) : 'STAF_UNIT';
  const unitCode: UnitCode | 'ALL' =
    role === 'SUPER_ADMIN' || role === 'MANAJEMEN' || role === 'MOD'
      ? 'ALL'
      : ((String(b.unitCode || 'RAD') as UnitCode) in UNIT_MAP ? (String(b.unitCode || 'RAD') as UnitCode) : 'RAD');
  const ranapZone = unitCode === 'RI' && role === 'STAF_UNIT' ? normalizeRanapZone(b.ranapZone) : null;
  const rajalPoliScope =
    unitCode === 'RJ' && Array.isArray(b.rajalPoliScope)
      ? (b.rajalPoliScope as unknown[]).map((s) => String(s).trim()).filter(Boolean)
      : null;

  const old = toPublicUser(existing);
  existing.namaLengkap = namaLengkap;
  existing.jabatan = String(b.jabatan ?? existing.jabatan).trim();
  existing.nipStr = String(b.nipStr ?? existing.nipStr ?? '').trim() || undefined;
  existing.role = role;
  existing.unitCode = unitCode;
  existing.ranapZone = ranapZone;
  existing.rajalPoliScope = rajalPoliScope;
  existing.statusAktif = existing.id === actor.id ? true : b.statusAktif !== false;
  pushAudit(actor, 'UPDATE', 'users', existing.id, unitCode, `Mengedit profil akun petugas: ${existing.username} (${role})`, old as unknown as Record<string, unknown>, toPublicUser(existing) as unknown as Record<string, unknown>);
  saveState(state);
  res.json({ users: state.users.map(toPublicUser), rolePermissions: state.rolePermissions });
});

app.post('/api/users/:username/reset-password', requireAuth, requireFeature('manajemen_user_role'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 6) {
    res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
    return;
  }
  const target = state.users.find((u) => u.username.toLowerCase() === req.params.username.toLowerCase());
  if (!target) {
    res.status(404).json({ error: 'Akun petugas tidak ditemukan.' });
    return;
  }
  const { hash, salt } = hashPassword(newPassword);
  target.passwordHash = hash;
  target.passwordSalt = salt;
  pushAudit(actor, 'UPDATE', 'users', target.id, target.unitCode, `Admin mereset password akun ${target.username}`, null, { passwordReset: true });
  saveState(state);
  res.json({ ok: true, message: `Password untuk ${target.username} berhasil diperbarui.` });
});

app.delete('/api/users/:username', requireAuth, requireFeature('manajemen_user_role'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const targetName = req.params.username.toLowerCase();
  const target = state.users.find((u) => u.username.toLowerCase() === targetName);
  if (!target) { res.status(404).json({ error: 'Akun tidak ditemukan.' }); return; }
  if (target.role === 'SUPER_ADMIN' && state.users.filter((u) => u.role === 'SUPER_ADMIN' && u.statusAktif).length <= 1) {
    res.status(400).json({ error: 'Tidak dapat menghapus satu-satunya Super Admin aktif.' });
    return;
  }
  state.users = state.users.filter((u) => u.id !== target.id);
  pushAudit(actor, 'DELETE', 'users', target.id, target.unitCode, `Menghapus akun petugas ${target.username}`, toPublicUser(target) as unknown as Record<string, unknown>, null);
  saveState(state);
  res.json({ users: state.users.map(toPublicUser), rolePermissions: state.rolePermissions });
});

app.put('/api/rbac', requireAuth, requireFeature('manajemen_user_role'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const incoming = req.body?.rolePermissions as RolePermissionsMap | undefined;
  if (!incoming) { res.status(400).json({ error: 'Matriks hak akses tidak valid.' }); return; }
  const old = structuredClone(state.rolePermissions);
  // Keep SUPER_ADMIN permanently able to manage users/RBAC
  if (incoming.SUPER_ADMIN) {
    incoming.SUPER_ADMIN.manajemen_user_role = true;
    incoming.SUPER_ADMIN.akses_lintas_unit = true;
  }
  state.rolePermissions = incoming;
  pushAudit(actor, 'RBAC', 'role_permissions', 'RBAC_MATRIX', 'ALL', 'Memperbarui matriks hak akses fitur per role', old as unknown as Record<string, unknown>, incoming as unknown as Record<string, unknown>);
  broadcastEvent('rbac:updated', state.rolePermissions, 'ALL');
  saveState(state);
  res.json({ rolePermissions: state.rolePermissions });
});

// ===================== REPORT LOGS =====================
app.post('/api/reports/log', requireAuth, requireFeature('generate_laporan'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const b = req.body || {};
  const item = {
    id: `LAP-${Date.now().toString(36).toUpperCase()}`,
    timestamp: formatIndoDateTime(new Date().toISOString()),
    format: (b.format === 'PPTX' || b.format === 'EXCEL' ? b.format : 'PDF') as 'PDF' | 'PPTX' | 'EXCEL',
    unitScope: resolveAllowedUnitScope(user, String(b.unitScope || '')),
    periodeTipe: String(b.periodeTipe || 'Tahunan'),
    periodeLabel: String(b.periodeLabel || ''),
    totalPasien: Number(b.totalPasien || 0),
    capaianMutu: Number(b.capaianMutu || 0),
    angkaReject: Number(b.angkaReject || 0),
    pembuat: user.namaLengkap,
  };
  state.reportLogs.unshift(item);
  pushAudit(user, 'EXPORT', 'report_logs', item.id, item.unitScope, `Mengunduh laporan ${item.format} (${item.unitScope}) periode ${item.periodeLabel}`, null, item as unknown as Record<string, unknown>);
  pushNotification(
    `Laporan ${item.format} Diunduh`,
    `${user.namaLengkap} mengekspor laporan ${item.unitScope === 'ALL' ? 'Lintas Unit' : UNIT_MAP[item.unitScope].shortName} (${item.periodeLabel}).`,
    'info',
    'laporan',
    item.unitScope,
    user.namaLengkap,
    item.id
  );
  saveState(state);
  res.status(201).json({ log: item, reportLogs: state.reportLogs });
});

// ===================== GEMINI AI ROUTES (SERVER-SIDE ONLY) =====================
app.post('/api/ai/extract-record', requireAuth, requireFeature('input_data'), async (req: AuthedRequest, res) => {
  try {
    const user = req.user!;
    const noteText = String(req.body?.noteText || '').trim();
    const unitCode = (String(req.body?.unitCode || (user.unitCode === 'ALL' ? 'RAD' : user.unitCode)) as UnitCode);
    if (!noteText || noteText.length < 6) {
      res.status(400).json({ error: 'Tempelkan teks catatan medis atau rujukan minimal 6 karakter.' });
      return;
    }
    if (!(unitCode in UNIT_MAP)) {
      res.status(400).json({ error: 'Kode unit tidak valid.' });
      return;
    }
    const unitExams = state.master.pemeriksaan.filter((e) => e.unitCode === unitCode && e.statusAktif);
    const docs = state.master.dokterList.filter((d) => d.statusAktif).map((d) => d.nama);
    const extracted = await extractRecordFromNote(noteText, unitCode, unitExams, docs);
    res.json({ extracted });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal mengekstrak data dengan AI.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/map-simrs-columns', requireAuth, requireFeature('input_data'), async (req: AuthedRequest, res) => {
  try {
    const user = req.user!;
    const unitCode = (String(req.body?.unitCode || (user.unitCode === 'ALL' ? 'RAD' : user.unitCode)) as UnitCode);
    if (!(unitCode in UNIT_MAP)) {
      res.status(400).json({ error: 'Kode unit tidak valid.' });
      return;
    }
    if (!canCrossUnit(user) && unitCode !== user.unitCode) {
      res.status(403).json({ error: 'Anda hanya dapat mengimpor data ke unit tugas Anda.' });
      return;
    }
    const headers = Array.isArray(req.body?.headers)
      ? req.body.headers.map((h: unknown) => String(h || '').trim()).filter(Boolean).slice(0, 80)
      : [];
    const sampleRows = Array.isArray(req.body?.sampleRows) ? req.body.sampleRows.slice(0, 4) : [];
    if (headers.length === 0) {
      res.status(400).json({ error: 'Daftar kolom Excel/CSV kosong.' });
      return;
    }
    const result = await mapSimrsColumnsWithAi(headers, sampleRows, unitCode);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memetakan kolom SIMRS dengan AI.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/parse-simrs-batch', requireAuth, requireFeature('input_data'), async (req: AuthedRequest, res) => {
  try {
    const user = req.user!;
    const unitCode = (String(req.body?.unitCode || (user.unitCode === 'ALL' ? 'RAD' : user.unitCode)) as UnitCode);
    if (!(unitCode in UNIT_MAP)) {
      res.status(400).json({ error: 'Kode unit tidak valid.' });
      return;
    }
    if (!canCrossUnit(user) && unitCode !== user.unitCode) {
      res.status(403).json({ error: 'Anda hanya dapat mengimpor data ke unit tugas Anda.' });
      return;
    }

    const textContent = String(req.body?.textContent || '').trim();
    const mediaBase64 = typeof req.body?.mediaBase64 === 'string' ? req.body.mediaBase64.trim() : '';
    const mediaMimeType = typeof req.body?.mediaMimeType === 'string' ? req.body.mediaMimeType.trim().toLowerCase() : '';

    if (!textContent && !mediaBase64) {
      res.status(400).json({ error: 'Tempelkan teks SIMRS atau unggah file foto/PDF terlebih dahulu.' });
      return;
    }
    if (mediaBase64) {
      if (!ALLOWED_SIMRS_MEDIA_MIMES.includes(mediaMimeType)) {
        res.status(400).json({ error: 'Format file tidak didukung. Gunakan PNG, JPG, WEBP, atau PDF.' });
        return;
      }
      const approxBytes = Math.ceil((mediaBase64.length * 3) / 4);
      if (approxBytes > MAX_SIMRS_MEDIA_BYTES) {
        res.status(400).json({ error: 'Ukuran file foto/PDF melebihi batas maksimal 10 MB.' });
        return;
      }
    }

    const unitExams = state.master.pemeriksaan
      .filter((e) => e.unitCode === unitCode && e.statusAktif)
      .map((e) => e.nama);
    const docs = state.master.dokterList.filter((d) => d.statusAktif).map((d) => d.nama);
    const locations = state.master.modalitasList
      .filter((m) => m.unitCode === unitCode && m.statusAktif)
      .map((m) => m.nama);

    const result = await parseSimrsBatchWithAi({
      unitCode,
      textContent: textContent || undefined,
      mediaBase64: mediaBase64 || undefined,
      mediaMimeType: mediaMimeType === 'image/jpg' ? 'image/jpeg' : mediaMimeType || undefined,
      catalogNames: unitExams,
      doctors: docs,
      locations: locations.length > 0 ? locations : UNIT_MAP[unitCode].defaultLocations,
    });

    res.json({
      rows: result.rows.slice(0, MAX_SIMRS_IMPORT_ROWS),
      summaryNote: result.summaryNote,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal membaca dokumen SIMRS dengan AI.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/executive-summary', requireAuth, requireFeature('dashboard'), async (req: AuthedRequest, res) => {
  try {
    const user = req.user!;
    const unitScope = resolveAllowedUnitScope(user, String(req.body?.unitScope || ''));
    const filter = parsePeriodFilter((req.body?.filter || {}) as Record<string, unknown>);
    const periodLabel = String(req.body?.periodLabel || `Tahun ${filter.tahun}`);
    const analytics = computeAnalytics(state.records, state.targets, unitScope, filter);
    const points = await generateExecutiveSummary(analytics, periodLabel);
    res.json({ points, generatedAt: formatIndoDateTime(new Date().toISOString()) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menyusun analisis eksekutif AI.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/detect-anomalies', requireAuth, requireFeature('dashboard'), async (req: AuthedRequest, res) => {
  try {
    const user = req.user!;
    const unitScope = resolveAllowedUnitScope(user, String(req.body?.unitScope || ''));
    const filter = parsePeriodFilter((req.body?.filter || {}) as Record<string, unknown>);
    const analytics = computeAnalytics(state.records, state.targets, unitScope, filter);
    const pendingRef = state.referrals.filter((r) => r.status !== 'Selesai').length;
    const criticalRef = state.referrals.filter((r) => r.status !== 'Selesai' && r.prioritas === 'Kritis').length;
    const result = await detectSlaAnomalies(analytics, pendingRef, criticalRef);

    // Push critical anomalies as live notifications
    const topCritical = result.anomalies.filter((a) => a.severity === 'critical').slice(0, 2);
    topCritical.forEach((an) => {
      const target = an.unitCode !== 'ALL' && an.unitCode in UNIT_MAP ? (an.unitCode as UnitCode) : 'ALL';
      pushNotification(
        `Deteksi AI · ${an.title}`,
        `${an.detail} Saran: ${an.recommendation}`,
        'critical',
        'sla',
        target,
        'Analisis SLA AI'
      );
    });
    saveState(state);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menjalankan deteksi anomali SLA AI.';
    res.status(502).json({ error: message });
  }
});

// ===================== BANK DARAH (BDRS) =====================
function ensureBdrsState() {
  if (!state.bdrs) {
    state.bdrs = createInitialBdrsSeed();
    saveState(state);
  }
  return state.bdrs;
}

function canAccessBdrs(user: UserProfile): boolean {
  return canCrossUnit(user) || user.unitCode === 'BDR';
}

function canManageBdrs(user: UserProfile): boolean {
  return canCrossUnit(user) || (user.unitCode === 'BDR' && user.role === 'KEPALA_UNIT');
}

function releaseBagsForRequest(requestId: string, todayIso: string) {
  const bdrs = ensureBdrsState();
  for (const bag of bdrs.bags) {
    if (bag.requestId === requestId && bag.statusKantong === 'Terpakai') {
      bag.statusKantong = 'Tersedia';
      bag.requestId = undefined;
      bag.updatedAt = todayIso;
    }
  }
}

app.get('/api/bdrs/bootstrap', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessBdrs(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke modul BDRS.' });
    return;
  }
  const bdrs = ensureBdrsState();
  res.json({ bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings) });
});

app.post('/api/bdrs/requests', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessBdrs(user)) {
    res.status(403).json({ error: 'Akses BDRS ditolak.' });
    return;
  }
  const bdrs = ensureBdrsState();
  const body = req.body || {};
  const todayIso = getTodayIsoLocal();
  const nowIso = new Date().toISOString();

  const namaPasien = String(body.namaPasien || '').trim();
  if (!namaPasien) {
    res.status(400).json({ error: 'Nama pasien wajib diisi.' });
    return;
  }
  const golDarah = String(body.golDarah || 'O').toUpperCase() as BloodGroup;
  if (!BLOOD_GROUPS.includes(golDarah)) {
    res.status(400).json({ error: 'Golongan darah tidak valid.' });
    return;
  }
  const rhesus = (String(body.rhesus || 'Positif (+)')) as RhesusType;
  if (!RHESUS_OPTIONS.includes(rhesus)) {
    res.status(400).json({ error: 'Rhesus tidak valid.' });
    return;
  }
  const status = (String(body.status || 'Menunggu')) as BdrsRequestStatus;
  if (!BDRS_REQUEST_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Status permintaan BDRS tidak valid.' });
    return;
  }
  const komponen = String(body.komponen || 'PRC').trim().toUpperCase();
  const jumlahKantong = Math.max(1, Math.min(50, Math.floor(Number(body.jumlahKantong) || 1)));
  const manualBagNos: string[] = Array.isArray(body.selectedBagNumbers)
    ? body.selectedBagNumbers.map((x: unknown) => String(x).trim().toUpperCase()).filter(Boolean)
    : [];

  const nextNum = bdrs.requests.length + 1;
  const id = `PRM-${String(nextNum).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;

  let assignedBagNumbers: string[] = [];
  let modeMsg = 'Permintaan darah berhasil ditambahkan.';

  if (status === 'Terpenuhi' || manualBagNos.length > 0) {
    if (manualBagNos.length > 0) {
      const foundBags: BdrsBloodBag[] = [];
      for (const no of manualBagNos) {
        const bag = bdrs.bags.find((b) => b.noKantong.toUpperCase() === no);
        if (!bag || bag.statusKantong !== 'Tersedia') {
          res.status(409).json({ error: `Kantong ${no} tidak tersedia untuk dialokasikan.` });
          return;
        }
        const diff = daysUntilExpiry(bag.tglKadaluarsa, todayIso);
        if (diff === null || diff < 0) {
          res.status(409).json({ error: `Kantong ${no} sudah kadaluarsa dan tidak dapat digunakan.` });
          return;
        }
        foundBags.push(bag);
      }
      for (const bag of foundBags) {
        bag.statusKantong = 'Terpakai';
        bag.requestId = id;
        bag.updatedAt = todayIso;
      }
      assignedBagNumbers = foundBags.map((b) => b.noKantong);
      modeMsg = `Kantong pilihan (${assignedBagNumbers.join(', ')}) berhasil dialokasikan.`;
    } else if (status === 'Terpenuhi') {
      const chosen = selectFefoBags(bdrs.bags, golDarah, rhesus, komponen, jumlahKantong, todayIso);
      if (chosen.length < jumlahKantong) {
        res.status(409).json({
          error: `Stok darah kompatibel (${golDarah} ${rhesus} - ${komponen}) belum kadaluarsa tidak mencukupi. Tersedia: ${chosen.length} kantong, dibutuhkan: ${jumlahKantong} kantong.`,
        });
        return;
      }
      for (const bag of chosen) {
        bag.statusKantong = 'Terpakai';
        bag.requestId = id;
        bag.updatedAt = todayIso;
      }
      assignedBagNumbers = chosen.map((b) => b.noKantong);
      modeMsg = `Permintaan terpenuhi! Stok dipotong otomatis (FEFO): ${assignedBagNumbers.join(', ')}.`;
    }
  }

  const newReq: BdrsRequest = {
    id,
    tglPermintaan: normalizeIsoDate(String(body.tglPermintaan || todayIso)) || todayIso,
    noRm: String(body.noRm || '').trim(),
    namaPasien,
    jenisKelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
    golDarah,
    rhesus,
    komponen,
    jumlahKantong,
    ruangan: String(body.ruangan || '').trim(),
    dokterPengirim: String(body.dokterPengirim || '').trim(),
    diagnosa: String(body.diagnosa || '').trim(),
    indikasiTransfusi: String(body.indikasiTransfusi || '').trim(),
    hbPasien: String(body.hbPasien || '').trim(),
    petugasPemeriksa: String(body.petugasPemeriksa || user.namaLengkap).trim(),
    hasilCrossmatch: String(body.hasilCrossmatch || (status === 'Pemeriksaan Crossmatch' ? 'Sedang Proses Inkubasi' : status === 'Siap Diambil' || status === 'Terpenuhi' ? BDRS_DEFAULT_CROSSMATCH_TEMPLATE : 'Menunggu Pemeriksaan')).trim(),
    kantongDiberikan: assignedBagNumbers.join(', '),
    status,
    tglSelesai: status === 'Terpenuhi' ? nowIso : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  bdrs.requests.unshift(newReq);
  pushAudit(user, 'INSERT', 'bdrs_requests', newReq.id, 'BDR', `Permintaan darah ${newReq.id} (${newReq.namaPasien}) · ${golDarah} ${rhesus} · ${jumlahKantong} ${komponen} · Status: ${status}`, null, newReq as unknown as Record<string, unknown>);
  saveState(state);
  broadcastEvent('bdrs:updated', { action: 'request_created', id: newReq.id }, 'BDR');
  res.status(201).json({
    request: newReq,
    bdrs,
    lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings),
    message: modeMsg,
  });
});

app.put('/api/bdrs/requests/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessBdrs(user)) {
    res.status(403).json({ error: 'Akses BDRS ditolak.' });
    return;
  }
  const bdrs = ensureBdrsState();
  const idx = bdrs.requests.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Data permintaan darah tidak ditemukan.' });
    return;
  }
  const existing = bdrs.requests[idx];
  const oldSnap = { ...existing } as unknown as Record<string, unknown>;
  const body = req.body || {};
  const todayIso = getTodayIsoLocal();
  const nowIso = new Date().toISOString();

  const golDarah = (String(body.golDarah || existing.golDarah).toUpperCase()) as BloodGroup;
  if (!BLOOD_GROUPS.includes(golDarah)) {
    res.status(400).json({ error: 'Golongan darah tidak valid.' });
    return;
  }
  const rhesus = (String(body.rhesus || existing.rhesus)) as RhesusType;
  if (!RHESUS_OPTIONS.includes(rhesus)) {
    res.status(400).json({ error: 'Rhesus tidak valid.' });
    return;
  }
  const status = (String(body.status || existing.status)) as BdrsRequestStatus;
  if (!BDRS_REQUEST_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Status permintaan BDRS tidak valid.' });
    return;
  }
  const komponen = String(body.komponen || existing.komponen).trim().toUpperCase();
  const jumlahKantong = Math.max(1, Math.min(50, Math.floor(Number(body.jumlahKantong ?? existing.jumlahKantong) || 1)));
  const manualBagNos: string[] | null = Array.isArray(body.selectedBagNumbers)
    ? body.selectedBagNumbers.map((x: unknown) => String(x).trim().toUpperCase()).filter(Boolean)
    : null;

  let assignedBagNumbers = existing.kantongDiberikan
    ? existing.kantongDiberikan.split(',').map((s) => s.trim()).filter(Boolean)
    : [];
  let modeMsg = 'Permintaan darah berhasil diperbarui.';

  if (status === 'Dibatalkan' || status === 'Menunggu') {
    if (assignedBagNumbers.length > 0) {
      releaseBagsForRequest(existing.id, todayIso);
      assignedBagNumbers = [];
      modeMsg = 'Status diperbarui & kantong darah terkait otomatis dikembalikan ke stok Tersedia.';
    }
  } else if (manualBagNos && manualBagNos.length > 0) {
    // Validate candidate manual bags (allowing bags already assigned to this same request)
    const targetBags: BdrsBloodBag[] = [];
    for (const no of manualBagNos) {
      const bag = bdrs.bags.find((b) => b.noKantong.toUpperCase() === no);
      if (!bag) {
        res.status(409).json({ error: `Nomor kantong ${no} tidak ditemukan di inventaris.` });
        return;
      }
      if (bag.statusKantong !== 'Tersedia' && bag.requestId !== existing.id) {
        res.status(409).json({ error: `Kantong ${no} sedang berstatus ${bag.statusKantong}.` });
        return;
      }
      if (bag.requestId !== existing.id) {
        const diff = daysUntilExpiry(bag.tglKadaluarsa, todayIso);
        if (diff === null || diff < 0) {
          res.status(409).json({ error: `Kantong ${no} sudah kadaluarsa.` });
          return;
        }
      }
      targetBags.push(bag);
    }
    releaseBagsForRequest(existing.id, todayIso);
    for (const bag of targetBags) {
      bag.statusKantong = 'Terpakai';
      bag.requestId = existing.id;
      bag.updatedAt = todayIso;
    }
    assignedBagNumbers = targetBags.map((b) => b.noKantong);
    modeMsg = `Alokasi kantong diperbarui: ${assignedBagNumbers.join(', ')}.`;
  } else if (status === 'Terpenuhi' && assignedBagNumbers.length === 0) {
    const chosen = selectFefoBags(bdrs.bags, golDarah, rhesus, komponen, jumlahKantong, todayIso);
    if (chosen.length < jumlahKantong) {
      res.status(409).json({
        error: `Stok darah kompatibel (${golDarah} ${rhesus} - ${komponen}) belum kadaluarsa tidak mencukupi. Tersedia: ${chosen.length}, dibutuhkan: ${jumlahKantong}.`,
      });
      return;
    }
    for (const bag of chosen) {
      bag.statusKantong = 'Terpakai';
      bag.requestId = existing.id;
      bag.updatedAt = todayIso;
    }
    assignedBagNumbers = chosen.map((b) => b.noKantong);
    modeMsg = `Permintaan terpenuhi! Stok dipotong otomatis (FEFO): ${assignedBagNumbers.join(', ')}.`;
  }

  const updated: BdrsRequest = {
    ...existing,
    tglPermintaan: body.tglPermintaan ? normalizeIsoDate(String(body.tglPermintaan)) : existing.tglPermintaan,
    noRm: body.noRm !== undefined ? String(body.noRm).trim() : existing.noRm,
    namaPasien: body.namaPasien !== undefined ? String(body.namaPasien).trim() || existing.namaPasien : existing.namaPasien,
    jenisKelamin: body.jenisKelamin === 'Perempuan' || body.jenisKelamin === 'Laki-laki' ? body.jenisKelamin : existing.jenisKelamin,
    golDarah,
    rhesus,
    komponen,
    jumlahKantong,
    ruangan: body.ruangan !== undefined ? String(body.ruangan).trim() : existing.ruangan,
    dokterPengirim: body.dokterPengirim !== undefined ? String(body.dokterPengirim).trim() : existing.dokterPengirim,
    diagnosa: body.diagnosa !== undefined ? String(body.diagnosa).trim() : existing.diagnosa,
    indikasiTransfusi: body.indikasiTransfusi !== undefined ? String(body.indikasiTransfusi).trim() : existing.indikasiTransfusi,
    hbPasien: body.hbPasien !== undefined ? String(body.hbPasien).trim() : existing.hbPasien,
    petugasPemeriksa: body.petugasPemeriksa !== undefined ? String(body.petugasPemeriksa).trim() : existing.petugasPemeriksa,
    hasilCrossmatch: body.hasilCrossmatch !== undefined ? String(body.hasilCrossmatch).trim() : existing.hasilCrossmatch,
    kantongDiberikan: assignedBagNumbers.join(', '),
    status,
    tglSelesai: status === 'Terpenuhi' ? existing.tglSelesai || nowIso : status === 'Dibatalkan' ? undefined : existing.tglSelesai,
    updatedAt: nowIso,
  };

  bdrs.requests[idx] = updated;
  pushAudit(user, 'UPDATE', 'bdrs_requests', updated.id, 'BDR', `Memperbarui permintaan darah ${updated.id} -> Status: ${status}${updated.kantongDiberikan ? ` [${updated.kantongDiberikan}]` : ''}`, oldSnap, updated as unknown as Record<string, unknown>);
  saveState(state);
  broadcastEvent('bdrs:updated', { action: 'request_updated', id: updated.id }, 'BDR');
  res.json({
    request: updated,
    bdrs,
    lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings),
    message: modeMsg,
  });
});

app.delete('/api/bdrs/requests/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageBdrs(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit BDRS / Manajemen / Admin yang dapat menghapus permintaan.' });
    return;
  }
  const bdrs = ensureBdrsState();
  const idx = bdrs.requests.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Permintaan tidak ditemukan.' });
    return;
  }
  const [removed] = bdrs.requests.splice(idx, 1);
  releaseBagsForRequest(removed.id, getTodayIsoLocal());
  pushAudit(user, 'DELETE', 'bdrs_requests', removed.id, 'BDR', `Menghapus permintaan darah ${removed.id} (${removed.namaPasien}) & rollback stok bila ada`, removed as unknown as Record<string, unknown>, null);
  saveState(state);
  broadcastEvent('bdrs:updated', { action: 'request_deleted', id: removed.id }, 'BDR');
  res.json({ bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings), message: 'Permintaan dihapus & stok kantong dikembalikan.' });
});

app.post('/api/bdrs/restocks', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessBdrs(user)) {
    res.status(403).json({ error: 'Akses BDRS ditolak.' });
    return;
  }
  const bdrs = ensureBdrsState();
  const body = req.body || {};
  const todayIso = getTodayIsoLocal();
  const nowIso = new Date().toISOString();

  const golDarah = String(body.golDarah || 'O').toUpperCase() as BloodGroup;
  const rhesus = String(body.rhesus || 'Positif (+)') as RhesusType;
  if (!BLOOD_GROUPS.includes(golDarah) || !RHESUS_OPTIONS.includes(rhesus)) {
    res.status(400).json({ error: 'Golongan darah atau rhesus tidak valid.' });
    return;
  }
  const komponen = String(body.komponen || 'PRC').trim().toUpperCase();
  const jumlahKantong = Math.max(1, Math.min(200, Math.floor(Number(body.jumlahKantong) || 1)));
  const tglRestok = normalizeIsoDate(String(body.tglRestok || todayIso)) || todayIso;
  const tglSadap = normalizeIsoDate(String(body.tglSadap || todayIso)) || todayIso;
  const tglKadaluarsa = normalizeIsoDate(String(body.tglKadaluarsa || ''));
  if (!tglKadaluarsa) {
    res.status(400).json({ error: 'Tanggal kadaluarsa wajib diisi.' });
    return;
  }
  const namaUtd = String(body.namaUtd || '').trim() || bdrs.utdSources[0]?.nama || 'UTD PMI Kabupaten Karawang';
  const volumeMl = Math.max(10, Math.min(1000, Math.floor(Number(body.volumeMl) || getComponentVolumeDefault(komponen, bdrs.components))));

  const bagNos = generateBagNumbers(golDarah, komponen, jumlahKantong, tglRestok, String(body.daftarNoKantong || ''));
  const existingSet = new Set(bdrs.bags.map((b) => b.noKantong.toUpperCase()));
  for (const no of bagNos) {
    if (existingSet.has(no.toUpperCase())) {
      res.status(409).json({ error: `Nomor kantong ${no} sudah terdaftar di stok.` });
      return;
    }
  }

  const restockId = `RST-${String(bdrs.restocks.length + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;
  const newBags: BdrsBloodBag[] = bagNos.map((noKantong, i) => ({
    id: `BAG-${Date.now().toString().slice(-6)}-${i + 1}`,
    noKantong,
    golDarah,
    rhesus,
    komponen,
    volumeMl,
    tglSadap,
    tglKadaluarsa,
    asalUtd: namaUtd,
    statusKantong: 'Tersedia',
    restockId,
    updatedAt: todayIso,
  }));

  const newRestock: BdrsRestock = {
    id: restockId,
    tglRestok,
    namaUtd,
    noBeritaAcara: String(body.noBeritaAcara || '-').trim() || '-',
    golDarah,
    rhesus,
    komponen,
    jumlahKantong: newBags.length,
    daftarNoKantong: bagNos.join(', '),
    tglSadap,
    tglKadaluarsa,
    volumeMl,
    petugasPenerima: String(body.petugasPenerima || user.namaLengkap).trim(),
    keterangan: String(body.keterangan || 'Droping UTD PMI').trim(),
    createdAt: nowIso,
  };

  bdrs.restocks.unshift(newRestock);
  bdrs.bags.unshift(...newBags);
  pushAudit(user, 'INSERT', 'bdrs_restocks', restockId, 'BDR', `Restok ${newBags.length} kantong ${golDarah} ${rhesus} (${komponen}) dari ${namaUtd}`, null, newRestock as unknown as Record<string, unknown>);
  saveState(state);
  broadcastEvent('bdrs:updated', { action: 'restock_created', id: restockId }, 'BDR');
  res.status(201).json({
    restock: newRestock,
    bdrs,
    lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings),
    message: `Restok berhasil! ${newBags.length} kantong darah ditambahkan ke Stok FEFO.`,
  });
});

app.post('/api/bdrs/bags', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessBdrs(user)) {
    res.status(403).json({ error: 'Akses BDRS ditolak.' });
    return;
  }
  const bdrs = ensureBdrsState();
  const body = req.body || {};
  const todayIso = getTodayIsoLocal();
  const noKantong = String(body.noKantong || '').trim().toUpperCase();
  if (!noKantong) {
    res.status(400).json({ error: 'Nomor kantong wajib diisi.' });
    return;
  }
  if (bdrs.bags.some((b) => b.noKantong.toUpperCase() === noKantong)) {
    res.status(409).json({ error: `Nomor kantong ${noKantong} sudah ada.` });
    return;
  }
  const golDarah = String(body.golDarah || 'O').toUpperCase() as BloodGroup;
  const rhesus = String(body.rhesus || 'Positif (+)') as RhesusType;
  const statusKantong = String(body.statusKantong || 'Tersedia') as BdrsBagStatus;
  if (!BLOOD_GROUPS.includes(golDarah) || !RHESUS_OPTIONS.includes(rhesus) || !BDRS_BAG_STATUSES.includes(statusKantong)) {
    res.status(400).json({ error: 'Parameter kantong darah tidak valid.' });
    return;
  }
  const komponen = String(body.komponen || 'PRC').trim().toUpperCase();
  const newBag: BdrsBloodBag = {
    id: `BAG-${Date.now().toString().slice(-6)}`,
    noKantong,
    golDarah,
    rhesus,
    komponen,
    volumeMl: Math.max(10, Math.min(1000, Math.floor(Number(body.volumeMl) || getComponentVolumeDefault(komponen, bdrs.components)))),
    tglSadap: normalizeIsoDate(String(body.tglSadap || todayIso)) || todayIso,
    tglKadaluarsa: normalizeIsoDate(String(body.tglKadaluarsa || todayIso)) || todayIso,
    asalUtd: String(body.asalUtd || bdrs.utdSources[0]?.nama || 'UTD PMI Kabupaten Karawang').trim(),
    statusKantong,
    updatedAt: todayIso,
  };
  bdrs.bags.unshift(newBag);
  pushAudit(user, 'INSERT', 'bdrs_blood_bags', newBag.id, 'BDR', `Tambah kantong manual ${noKantong} (${golDarah} ${rhesus} ${komponen})`, null, newBag as unknown as Record<string, unknown>);
  saveState(state);
  broadcastEvent('bdrs:updated', { action: 'bag_created', id: newBag.id }, 'BDR');
  res.status(201).json({ bag: newBag, bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings) });
});

app.put('/api/bdrs/bags/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessBdrs(user)) {
    res.status(403).json({ error: 'Akses BDRS ditolak.' });
    return;
  }
  const bdrs = ensureBdrsState();
  const idx = bdrs.bags.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Kantong darah tidak ditemukan.' });
    return;
  }
  const body = req.body || {};
  const existing = bdrs.bags[idx];
  const statusKantong = (body.statusKantong ? String(body.statusKantong) : existing.statusKantong) as BdrsBagStatus;
  if (!BDRS_BAG_STATUSES.includes(statusKantong)) {
    res.status(400).json({ error: 'Status kantong tidak valid.' });
    return;
  }
  const updated: BdrsBloodBag = {
    ...existing,
    statusKantong,
    tglKadaluarsa: body.tglKadaluarsa ? normalizeIsoDate(String(body.tglKadaluarsa)) : existing.tglKadaluarsa,
    volumeMl: body.volumeMl ? Math.max(10, Math.min(1000, Math.floor(Number(body.volumeMl)))) : existing.volumeMl,
    requestId: statusKantong === 'Tersedia' ? undefined : existing.requestId,
    updatedAt: getTodayIsoLocal(),
  };
  bdrs.bags[idx] = updated;
  pushAudit(user, 'UPDATE', 'bdrs_blood_bags', updated.id, 'BDR', `Koreksi kantong ${updated.noKantong} -> Status: ${statusKantong}`, existing as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
  saveState(state);
  broadcastEvent('bdrs:updated', { action: 'bag_updated', id: updated.id }, 'BDR');
  res.json({ bag: updated, bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings) });
});

app.delete('/api/bdrs/bags/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageBdrs(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit BDRS / Manajemen / Admin yang dapat menghapus stok kantong.' });
    return;
  }
  const bdrs = ensureBdrsState();
  const idx = bdrs.bags.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Kantong darah tidak ditemukan.' });
    return;
  }
  const [removed] = bdrs.bags.splice(idx, 1);
  pushAudit(user, 'DELETE', 'bdrs_blood_bags', removed.id, 'BDR', `Menghapus kantong darah ${removed.noKantong}`, removed as unknown as Record<string, unknown>, null);
  saveState(state);
  broadcastEvent('bdrs:updated', { action: 'bag_deleted', id: removed.id }, 'BDR');
  res.json({ bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings) });
});

app.put('/api/bdrs/settings', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageBdrs(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit BDRS / Manajemen / Admin yang dapat mengubah pengaturan & harga.' });
    return;
  }
  const bdrs = ensureBdrsState();
  const body = req.body || {};
  const clampInt = (val: unknown, fallback: number, min = 0, max = 100000000) => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  };
  bdrs.settings = {
    minStokA: clampInt(body.minStokA, bdrs.settings.minStokA, 0, 500),
    minStokB: clampInt(body.minStokB, bdrs.settings.minStokB, 0, 500),
    minStokAb: clampInt(body.minStokAb, bdrs.settings.minStokAb, 0, 500),
    minStokO: clampInt(body.minStokO, bdrs.settings.minStokO, 0, 500),
    hargaPmiDefault: clampInt(body.hargaPmiDefault, bdrs.settings.hargaPmiDefault, 0, 50000000),
    tarifRsDefault: clampInt(body.tarifRsDefault, bdrs.settings.tarifRsDefault, 0, 50000000),
  };
  if (Array.isArray(body.components)) {
    for (const patch of body.components as Partial<BdrsComponentItem>[]) {
      const target = bdrs.components.find((c) => c.id === patch.id || c.kode === patch.kode);
      if (target) {
        if (patch.hargaPengeluaranPmi !== undefined) {
          target.hargaPengeluaranPmi = clampInt(patch.hargaPengeluaranPmi, target.hargaPengeluaranPmi, 0, 50000000);
        }
        if (patch.tarifPendapatanRs !== undefined) {
          target.tarifPendapatanRs = clampInt(patch.tarifPendapatanRs, target.tarifPendapatanRs, 0, 50000000);
        }
      }
    }
  }
  pushAudit(user, 'UPDATE', 'bdrs_settings', 'BDRS-SETTINGS', 'BDR', 'Memperbarui batas stok minimum & struktur harga BDRS', null, bdrs.settings as unknown as Record<string, unknown>);
  saveState(state);
  broadcastEvent('bdrs:updated', { action: 'settings_updated' }, 'BDR');
  res.json({ bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings), message: 'Pengaturan stok minimum & harga BDRS disimpan.' });
});

app.post('/api/bdrs/utd', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageBdrs(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit BDRS / Manajemen / Admin yang dapat mengubah data UTD PMI.' });
    return;
  }
  const bdrs = ensureBdrsState();
  const body = req.body || {};
  const nama = String(body.nama || '').trim();
  if (!nama) {
    res.status(400).json({ error: 'Nama UTD PMI wajib diisi.' });
    return;
  }
  const id = String(body.id || '').trim() || `UTD-${String(bdrs.utdSources.length + 1).padStart(3, '0')}`;
  const item: BdrsUtdSource = {
    id,
    kode: String(body.kode || `UTD-${Date.now().toString().slice(-3)}`).trim().toUpperCase(),
    nama,
    kota: String(body.kota || '').trim(),
    alamat: String(body.alamat || '').trim(),
    telepon: String(body.telepon || '').trim(),
    pic: String(body.pic || '').trim(),
    statusAktif: true,
  };
  const existingIdx = bdrs.utdSources.findIndex((u) => u.id === id);
  if (existingIdx >= 0) bdrs.utdSources[existingIdx] = item;
  else bdrs.utdSources.push(item);
  saveState(state);
  broadcastEvent('bdrs:updated', { action: 'utd_updated', id }, 'BDR');
  res.json({ utd: item, bdrs, message: 'Data UTD PMI berhasil disimpan.' });
});

// ===================== INSTALASI RAWAT INAP (SIM-RANAP) =====================
function ensureRanapState(): RanapBootstrapBundle {
  if (!state.ranap) {
    state.ranap = createInitialRanapSeed();
    saveState(state);
  }
  let dirty = false;
  if (!Array.isArray(state.ranap.bayiRawatGabung)) {
    state.ranap.bayiRawatGabung = [];
    dirty = true;
  }
  if (!state.ranap.references) {
    state.ranap.references = structuredClone(DEFAULT_RANAP_REFERENCES);
    dirty = true;
  }
  if (!Array.isArray(state.ranap.asuhanFatmawati)) {
    state.ranap.asuhanFatmawati = buildInitialFatmawatiSeed(
      state.ranap.episodes || [],
      state.ranap.bayiRawatGabung || []
    );
    dirty = true;
  }
  if (!state.ranap.fatmawatiTargets || typeof state.ranap.fatmawatiTargets !== 'object') {
    state.ranap.fatmawatiTargets = {};
    dirty = true;
  }
  if (dirty) saveState(state);
  return state.ranap;
}

function canAccessRanap(user: UserProfile): boolean {
  return (
    canCrossUnit(user) ||
    user.unitCode === 'RI' ||
    user.unitCode === 'IGD' ||
    user.unitCode === 'VK' ||
    user.unitCode === 'ICU' ||
    user.unitCode === 'IBS'
  );
}

function canWriteRanap(user: UserProfile): boolean {
  return (
    user.role === 'SUPER_ADMIN' ||
    (user.unitCode === 'RI' && (user.role === 'KEPALA_UNIT' || user.role === 'STAF_UNIT'))
  );
}

function canDeleteRanap(user: UserProfile): boolean {
  return canDeleteRanapEpisode(user);
}

// Public Zero-PII TV Bed Availability Display (no auth required, never exposes patient PII)
app.get('/api/public/ranap-tv', (_req, res) => {
  const ranap = ensureRanapState();
  res.json(buildPublicTvSummary(ranap.beds));
});

app.get('/api/ranap/bootstrap', requireAuth, (req: AuthedRequest, res) => {
  if (!canAccessRanap(req.user!)) {
    res.status(403).json({ error: 'Akses terbatas untuk Instalasi Rawat Inap, unit pengirim, dan manajemen.' });
    return;
  }
  res.json({ ranap: ensureRanapState() });
});

app.patch('/api/ranap/beds/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRanap(user)) {
    res.status(403).json({ error: 'Hanya petugas Rawat Inap atau Super Admin yang dapat mengubah status tempat tidur.' });
    return;
  }
  const ranap = ensureRanapState();
  const bed = ranap.beds.find((b) => b.id === req.params.id);
  if (!bed) {
    res.status(404).json({ error: 'Tempat tidur tidak ditemukan.' });
    return;
  }
  if (!canWriteRanapZone(user, bed.kodeZona)) {
    res.status(403).json({ error: `Akses ditolak: Anda hanya dapat mengubah status bed di zona Anda (${bed.namaZona} terkunci read-only).` });
    return;
  }
  const statusBed = String(req.body?.statusBed || 'READY') as RanapBedStatus;
  if (!['READY', 'CLEANING', 'MAINTENANCE'].includes(statusBed)) {
    res.status(400).json({ error: 'Status OCCUPIED hanya berubah melalui proses Admisi pasien.' });
    return;
  }
  const oldSnap = { ...bed };
  bed.statusBed = statusBed;
  bed.catatanBed = String(req.body?.catatanBed ?? '').trim().slice(0, 200);
  bed.activeEpisodeId = undefined;
  bed.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'UPDATE', 'ranap_beds', bed.id, 'RI', `Mengubah status bed ${bed.id} -> ${statusBed}`, oldSnap as unknown as Record<string, unknown>, bed as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'bed_updated', id: bed.id }, 'RI');
  res.json({ ranap, message: `Status ${bed.namaZona} ${bed.noKamar} ${bed.noBed} diubah ke ${statusBed}.` });
});

app.post('/api/ranap/episodes', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRanap(user)) {
    res.status(403).json({ error: 'Hanya petugas Rawat Inap atau Super Admin yang dapat mencatat admisi.' });
    return;
  }
  const ranap = ensureRanapState();
  const body = req.body || {};
  const bed = ranap.beds.find((b) => b.id === String(body.bedId || '').trim());
  if (!bed) {
    res.status(404).json({ error: 'Tempat tidur tujuan tidak ditemukan.' });
    return;
  }
  if (!canWriteRanapZone(user, bed.kodeZona)) {
    res.status(403).json({ error: `Akses ditolak: Anda hanya dapat menginput admisi pada zona Anda (${bed.namaZona} terkunci read-only).` });
    return;
  }
  if (bed.statusBed !== 'READY') {
    res.status(409).json({ error: 'Tempat tidur tidak berstatus READY.' });
    return;
  }
  const noRm = String(body.noRm || '').trim();
  const namaPasien = String(body.namaPasien || '').trim();
  if (!noRm || !namaPasien) {
    res.status(400).json({ error: 'No. RM dan Nama Pasien wajib diisi.' });
    return;
  }
  const nowIso = new Date().toISOString();
  const tglMasuk = normalizeIsoDate(String(body.tglMasuk || getTodayWibIso()));
  const tanggalLahir = normalizeIsoDate(String(body.tanggalLahir || '1985-01-01'));
  const age = computeRanapAgeGroup(tanggalLahir, tglMasuk);
  const jamBedReady = String(body.jamBedReady || '').slice(0, 5);
  const jamMasuk = String(body.jamMasuk || getCurrentWibTime()).slice(0, 5);
  const id = `RNP-${tglMasuk.slice(0, 4)}-${String(ranap.episodes.length + 1).padStart(4, '0')}-${Date.now().toString(36).slice(-2).toUpperCase()}`;

  const ep: RanapEpisode = {
    id,
    timestampInput: nowIso,
    periodeBulan: tglMasuk.slice(0, 7),
    periodeTriwulan: getQuarterFromIso(tglMasuk),
    tahun: Number(tglMasuk.slice(0, 4)),
    sifMasuk: (body.sifMasuk as ShiftCode) || detectActiveShift(),
    petugasInput: user.namaLengkap,
    kodeZona: bed.kodeZona,
    namaZona: bed.namaZona,
    noKamar: bed.noKamar,
    noBed: bed.noBed,
    kelasPerawatan: bed.kelas,
    bedId: bed.id,
    statusRawat: 'DIRAWAT',
    noRm,
    namaPasien,
    nik: String(body.nik || '').trim().slice(0, 20),
    jenisKelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
    tanggalLahir,
    usiaThn: age.usiaThn,
    kategoriUsia: age.kategoriUsia,
    jenisJaminan: String(body.jenisJaminan || 'BPJS Kesehatan'),
    asalMasuk: String(body.asalMasuk || 'IGD'),
    asalFaskes: String(body.asalFaskes || 'Datang Sendiri'),
    jenisKunjungan: body.jenisKunjungan === 'Lama' ? 'Lama' : 'Baru',
    statusPasien: body.statusPasien === 'Infeksius' ? 'Infeksius' : 'Non Infeksius',
    tglMasuk,
    jamBedReady,
    jamMasuk,
    durasiTransferMenit: jamBedReady ? diffMinutesWrap(jamBedReady, jamMasuk) : null,
    dpjp: String(body.dpjp || '').trim(),
    spesialisasi: String(body.spesialisasi || '').trim(),
    kodeIcd10: String(body.kodeIcd10 || '').trim().toUpperCase(),
    diagnosisMasuk: String(body.diagnosisMasuk || '').trim(),
    diagnosisKeluar: '',
    kasusTb: body.kasusTb === 'Ya' ? 'Ya' : 'Tidak',
    identifikasiPasien: body.identifikasiPasien === 'Tidak' ? 'Tidak' : 'Ya',
    skorRisikoJatuh: body.skorRisikoJatuh === 'Tinggi' ? 'Tinggi' : body.skorRisikoJatuh === 'Sedang' ? 'Sedang' : 'Rendah',
    asesmenKepSelesai: String(body.asesmenKepSelesai || ''),
    asesmenMedisSelesai: String(body.asesmenMedisSelesai || ''),
    statusAsesmen24J: evaluateAsesmen24JStatus(String(body.asesmenKepSelesai || ''), String(body.asesmenMedisSelesai || '')),
    upayaCegahJatuh: body.upayaCegahJatuh === 'Tidak' ? 'Tidak' : 'Ya',
    kejadianJatuhCacat: 'Tidak',
    kejadianHais: 'Tidak',
    kejadianIdo: 'Tidak',
    jenisInsiden: 'Tidak Cedera',
    sasaranKeselamatan: String(body.sasaranKeselamatan || 'SKP 1 · Ketepatan Identifikasi Pasien'),
    surveilancePpi: 'Tidak Ada',
    rencanaPulang: Boolean(body.rencanaPulang),
    tglKeluar: '',
    jamAccPulang: '',
    jamKeluar: '',
    durasiDokumenPulangMenit: null,
    caraKeluar: '',
    kategoriMeninggal: '',
    lamaDirawatLos: null,
    alasanRujuk: '',
    alasanAps: '',
    catatanKlinis: String(body.catatanKlinis || '').trim(),
    updatedAt: nowIso,
  };

  ranap.episodes.unshift(ep);
  bed.statusBed = 'OCCUPIED';
  bed.activeEpisodeId = ep.id;
  bed.catatanBed = '';
  bed.updatedAt = nowIso;
  saveState(state);
  pushAudit(user, 'INSERT', 'ranap_episodes', ep.id, 'RI', `Admisi ${ep.namaPasien} (${ep.noRm}) di ${ep.namaZona} ${ep.noKamar} ${ep.noBed}`, null, ep as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'episode_created', id: ep.id }, 'RI');
  res.status(201).json({ ranap, episode: ep, message: `Admisi ${ep.namaPasien} berhasil disimpan.` });
});

app.put('/api/ranap/episodes/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRanap(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mengubah episode Rawat Inap.' });
    return;
  }
  const ranap = ensureRanapState();
  const ep = ranap.episodes.find((e) => e.id === req.params.id);
  if (!ep) {
    res.status(404).json({ error: 'Episode pasien tidak ditemukan.' });
    return;
  }
  if (!canWriteRanapZone(user, ep.kodeZona)) {
    res.status(403).json({ error: `Akses ditolak: Anda hanya dapat mengubah episode pasien di zona Anda (${ep.namaZona} terkunci read-only).` });
    return;
  }
  const oldSnap = { ...ep };
  const body = req.body || {};
  const tglLahir = normalizeIsoDate(String(body.tanggalLahir || ep.tanggalLahir));
  const age = computeRanapAgeGroup(tglLahir, ep.tglMasuk);
  ep.noRm = String(body.noRm ?? ep.noRm).trim();
  ep.namaPasien = String(body.namaPasien ?? ep.namaPasien).trim();
  ep.nik = String(body.nik ?? ep.nik).trim();
  ep.jenisKelamin = body.jenisKelamin === 'Perempuan' ? 'Perempuan' : body.jenisKelamin === 'Laki-laki' ? 'Laki-laki' : ep.jenisKelamin;
  ep.tanggalLahir = tglLahir;
  ep.usiaThn = age.usiaThn;
  ep.kategoriUsia = age.kategoriUsia;
  ep.jenisJaminan = String(body.jenisJaminan ?? ep.jenisJaminan);
  ep.asalMasuk = String(body.asalMasuk ?? ep.asalMasuk);
  ep.asalFaskes = String(body.asalFaskes ?? ep.asalFaskes);
  ep.dpjp = String(body.dpjp ?? ep.dpjp);
  ep.kodeIcd10 = String(body.kodeIcd10 ?? ep.kodeIcd10).toUpperCase();
  ep.diagnosisMasuk = String(body.diagnosisMasuk ?? ep.diagnosisMasuk);
  ep.statusPasien = body.statusPasien === 'Infeksius' ? 'Infeksius' : body.statusPasien === 'Non Infeksius' ? 'Non Infeksius' : ep.statusPasien;
  ep.kasusTb = body.kasusTb === 'Ya' ? 'Ya' : body.kasusTb === 'Tidak' ? 'Tidak' : ep.kasusTb;
  ep.catatanKlinis = String(body.catatanKlinis ?? ep.catatanKlinis);
  if (body.rencanaPulang !== undefined) ep.rencanaPulang = Boolean(body.rencanaPulang);
  ep.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'UPDATE', 'ranap_episodes', ep.id, 'RI', `Memperbarui episode ${ep.id} (${ep.namaPasien})`, oldSnap as unknown as Record<string, unknown>, ep as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'episode_updated', id: ep.id }, 'RI');
  res.json({ ranap, episode: ep, message: 'Data episode diperbarui.' });
});

app.post('/api/ranap/episodes/:id/quality', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRanap(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mencatat mutu & visite.' });
    return;
  }
  const ranap = ensureRanapState();
  const ep = ranap.episodes.find((e) => e.id === req.params.id);
  if (!ep) {
    res.status(404).json({ error: 'Episode pasien tidak ditemukan.' });
    return;
  }
  if (!canWriteRanapZone(user, ep.kodeZona)) {
    res.status(403).json({ error: `Akses ditolak: Anda hanya dapat mencatat mutu & visite untuk pasien di zona Anda.` });
    return;
  }
  const body = req.body || {};
  const nowIso = new Date().toISOString();
  ep.asesmenKepSelesai = String(body.asesmenKepSelesai ?? ep.asesmenKepSelesai);
  ep.asesmenMedisSelesai = String(body.asesmenMedisSelesai ?? ep.asesmenMedisSelesai);
  ep.statusAsesmen24J = evaluateAsesmen24JStatus(ep.asesmenKepSelesai, ep.asesmenMedisSelesai);
  if (body.identifikasiPasien) ep.identifikasiPasien = body.identifikasiPasien === 'Tidak' ? 'Tidak' : 'Ya';
  if (body.upayaCegahJatuh) ep.upayaCegahJatuh = body.upayaCegahJatuh === 'Tidak' ? 'Tidak' : 'Ya';
  if (body.skorRisikoJatuh) ep.skorRisikoJatuh = body.skorRisikoJatuh;
  if (body.kejadianJatuhCacat) ep.kejadianJatuhCacat = body.kejadianJatuhCacat === 'Ya' ? 'Ya' : 'Tidak';
  if (body.kejadianHais) ep.kejadianHais = body.kejadianHais === 'Ya' ? 'Ya' : 'Tidak';
  if (body.kejadianIdo) ep.kejadianIdo = body.kejadianIdo === 'Ya' ? 'Ya' : 'Tidak';
  if (body.jenisInsiden) ep.jenisInsiden = String(body.jenisInsiden);
  if (body.sasaranKeselamatan) ep.sasaranKeselamatan = String(body.sasaranKeselamatan);
  if (body.surveilancePpi) ep.surveilancePpi = String(body.surveilancePpi);
  if (body.rencanaPulang !== undefined) ep.rencanaPulang = Boolean(body.rencanaPulang);
  ep.updatedAt = nowIso;

  if (body.jamVisite) {
    const tgl = normalizeIsoDate(String(body.tanggalVisite || getTodayWibIso()));
    const jamVisite = String(body.jamVisite).slice(0, 5);
    const log: RanapQualityLog = {
      id: `VSL-${Date.now().toString(36).toUpperCase()}`,
      tanggal: tgl,
      periodeBulan: tgl.slice(0, 7),
      kodeZona: ep.kodeZona,
      namaZona: ep.namaZona,
      episodeId: ep.id,
      noRm: ep.noRm,
      namaPasien: ep.namaPasien,
      dpjp: ep.dpjp,
      jamVisite,
      visiteOleh: String(body.visiteOleh || ep.dpjp),
      statusVisite: isVisiteTimeCompliant(jamVisite) ? 'Patuh' : 'Tidak Patuh',
      observasiIdentifikasi: ep.identifikasiPasien,
      observasiJatuh: ep.upayaCegahJatuh,
      petugasPencatat: user.namaLengkap,
      createdAt: nowIso,
    };
    ranap.qualityLogs.unshift(log);
  }
  saveState(state);
  pushAudit(user, 'UPDATE', 'ranap_quality_logs', ep.id, 'RI', `Log mutu & visite ${ep.namaPasien} (${ep.noRm})`, null, ep as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'quality_updated', id: ep.id }, 'RI');
  res.json({ ranap, message: 'Data mutu & visite harian tersimpan.' });
});

app.post('/api/ranap/episodes/:id/transfer', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRanap(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin memindahkan pasien.' });
    return;
  }
  const ranap = ensureRanapState();
  const ep = ranap.episodes.find((e) => e.id === req.params.id);
  const targetBed = ranap.beds.find((b) => b.id === String(req.body?.targetBedId || '').trim());
  if (!ep || !targetBed) {
    res.status(404).json({ error: 'Episode atau bed tujuan tidak ditemukan.' });
    return;
  }
  // Coordinator may transfer patients OUT from their own zone to any READY bed across zones
  if (!canWriteRanapZone(user, ep.kodeZona)) {
    res.status(403).json({ error: `Akses ditolak: Anda hanya dapat memutasi pasien dari zona milik Anda (${ep.namaZona}).` });
    return;
  }
  if (ep.statusRawat !== 'DIRAWAT') {
    res.status(400).json({ error: 'Hanya pasien berstatus DIRAWAT yang dapat dimutasi.' });
    return;
  }
  if (targetBed.statusBed !== 'READY') {
    res.status(409).json({ error: 'Bed tujuan tidak berstatus READY.' });
    return;
  }
  const oldBed = ranap.beds.find((b) => b.id === ep.bedId);
  const nowIso = new Date().toISOString();
  const tglMutasi = normalizeIsoDate(String(req.body?.tglMutasi || getTodayWibIso()));
  const jamMutasi = String(req.body?.jamMutasi || getCurrentWibTime()).slice(0, 5);
  const sameZone = ep.kodeZona === targetBed.kodeZona;

  if (oldBed) {
    oldBed.statusBed = 'CLEANING';
    oldBed.activeEpisodeId = undefined;
    oldBed.catatanBed = 'Pembersihan pasca mutasi pasien';
    oldBed.updatedAt = nowIso;
  }

  if (sameZone) {
    ep.bedId = targetBed.id;
    ep.noKamar = targetBed.noKamar;
    ep.noBed = targetBed.noBed;
    ep.kelasPerawatan = targetBed.kelas;
    ep.updatedAt = nowIso;
    targetBed.statusBed = 'OCCUPIED';
    targetBed.activeEpisodeId = ep.id;
    targetBed.updatedAt = nowIso;

    // Auto-sync attached active Bayi Rawat Gabung to new room/bed
    ranap.bayiRawatGabung.forEach((b) => {
      if (b.episodeIbuId === ep.id && b.statusBayi === 'RAWAT_GABUNG') {
        b.noKamar = targetBed.noKamar;
        b.noBed = targetBed.noBed;
        b.updatedAt = nowIso;
      }
    });
  } else {
    ep.statusRawat = 'PINDAH_ZONA';
    ep.tglKeluar = tglMutasi;
    ep.jamKeluar = jamMutasi;
    ep.caraKeluar = 'Pindah Zona / Ruang Intensif';
    ep.lamaDirawatLos = calculateLosDays(ep.tglMasuk, tglMutasi);
    ep.rencanaPulang = false;
    ep.updatedAt = nowIso;

    const newId = `RNP-${tglMutasi.slice(0, 4)}-${String(ranap.episodes.length + 1).padStart(4, '0')}-${Date.now().toString(36).slice(-2).toUpperCase()}`;
    const newEp: RanapEpisode = {
      ...ep,
      id: newId,
      timestampInput: nowIso,
      periodeBulan: tglMutasi.slice(0, 7),
      periodeTriwulan: getQuarterFromIso(tglMutasi),
      tahun: Number(tglMutasi.slice(0, 4)),
      sifMasuk: (req.body?.sifMasuk as ShiftCode) || detectActiveShift(),
      kodeZona: targetBed.kodeZona,
      namaZona: targetBed.namaZona,
      noKamar: targetBed.noKamar,
      noBed: targetBed.noBed,
      kelasPerawatan: targetBed.kelas,
      bedId: targetBed.id,
      statusRawat: 'DIRAWAT',
      asalMasuk: 'Pindah Zona',
      tglMasuk: tglMutasi,
      jamMasuk: jamMutasi,
      tglKeluar: '',
      jamAccPulang: '',
      jamKeluar: '',
      durasiDokumenPulangMenit: null,
      caraKeluar: '',
      kategoriMeninggal: '',
      lamaDirawatLos: null,
      rencanaPulang: false,
      catatanKlinis: String(req.body?.catatanKlinis || `Mutasi dari ${ep.namaZona}`),
      updatedAt: nowIso,
    };
    ranap.episodes.unshift(newEp);
    targetBed.statusBed = 'OCCUPIED';
    targetBed.activeEpisodeId = newId;
    targetBed.updatedAt = nowIso;

    // Auto-sync attached active Bayi Rawat Gabung to mother's new zone & episode
    ranap.bayiRawatGabung.forEach((b) => {
      if (b.episodeIbuId === ep.id && b.statusBayi === 'RAWAT_GABUNG') {
        b.episodeIbuId = newId;
        b.kodeZona = targetBed.kodeZona;
        b.namaZona = targetBed.namaZona;
        b.noKamar = targetBed.noKamar;
        b.noBed = targetBed.noBed;
        b.updatedAt = nowIso;
      }
    });
  }

  saveState(state);
  pushAudit(user, 'UPDATE', 'ranap_episodes', ep.id, 'RI', `${sameZone ? 'Mutasi kamar' : 'Pindah zona'} ${ep.namaPasien} -> ${targetBed.namaZona} ${targetBed.noKamar} ${targetBed.noBed}`, null, targetBed as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'episode_transferred', id: ep.id }, 'RI');
  res.json({ ranap, message: sameZone ? 'Mutasi kamar berhasil.' : 'Pindah zona lintas ruangan berhasil.' });
});

app.post('/api/ranap/episodes/:id/discharge', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRanap(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin memproses kepulangan pasien.' });
    return;
  }
  const ranap = ensureRanapState();
  const ep = ranap.episodes.find((e) => e.id === req.params.id);
  if (!ep) {
    res.status(404).json({ error: 'Episode pasien tidak ditemukan.' });
    return;
  }
  if (!canWriteRanapZone(user, ep.kodeZona)) {
    res.status(403).json({ error: `Akses ditolak: Anda hanya dapat memproses kepulangan pasien di zona Anda (${ep.namaZona}).` });
    return;
  }
  const nowIso = new Date().toISOString();
  const body = req.body || {};
  const tglKeluar = normalizeIsoDate(String(body.tglKeluar || getTodayWibIso()));
  const jamAccPulang = String(body.jamAccPulang || '').slice(0, 5);
  const jamKeluar = String(body.jamKeluar || getCurrentWibTime()).slice(0, 5);
  const caraKeluar = String(body.caraKeluar || 'Pulang Sembuh / Perbaikan');
  const isMeninggal = caraKeluar.toLowerCase().includes('meninggal');
  const isDirujuk = caraKeluar.toLowerCase().includes('dirujuk');
  const isPindah = caraKeluar.toLowerCase().includes('pindah');

  ep.statusRawat = isMeninggal ? 'MENINGGAL' : isDirujuk ? 'DIRUJUK' : isPindah ? 'PINDAH_ZONA' : 'PULANG';
  ep.tglKeluar = tglKeluar;
  ep.jamAccPulang = jamAccPulang;
  ep.jamKeluar = jamKeluar;
  ep.durasiDokumenPulangMenit = jamAccPulang ? diffMinutesWrap(jamAccPulang, jamKeluar) : null;
  ep.caraKeluar = caraKeluar;
  ep.kategoriMeninggal = caraKeluar.includes('< 48') ? '< 48 Jam' : caraKeluar.includes('>= 48') ? '>= 48 Jam' : '';
  ep.lamaDirawatLos = calculateLosDays(ep.tglMasuk, tglKeluar);
  ep.diagnosisKeluar = String(body.diagnosisKeluar || ep.diagnosisMasuk || '');
  ep.alasanRujuk = String(body.alasanRujuk || '');
  ep.alasanAps = String(body.alasanAps || '');
  ep.rencanaPulang = false;
  ep.updatedAt = nowIso;

  const bed = ranap.beds.find((b) => b.id === ep.bedId);
  if (bed) {
    bed.statusBed = 'CLEANING';
    bed.activeEpisodeId = undefined;
    bed.catatanBed = 'Pembersihan & disinfeksi pasca pasien pulang';
    bed.updatedAt = nowIso;
  }

  let dischargedBabies = 0;
  if (body.pulangkanBayiRg !== false) {
    ranap.bayiRawatGabung.forEach((b) => {
      if (b.episodeIbuId === ep.id && b.statusBayi === 'RAWAT_GABUNG') {
        b.statusBayi = 'PULANG_BERSAMA_IBU';
        b.tglKeluar = tglKeluar;
        b.jamKeluar = jamKeluar;
        b.alasanStatus = 'Pulang bersama Ibu';
        b.updatedAt = nowIso;
        dischargedBabies += 1;
      }
    });
  }

  saveState(state);
  pushAudit(user, 'UPDATE', 'ranap_episodes', ep.id, 'RI', `Pulang ${ep.namaPasien} (${caraKeluar}) · LOS ${ep.lamaDirawatLos} hr${dischargedBabies > 0 ? ` + ${dischargedBabies} Bayi RG` : ''}`, null, ep as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'episode_discharged', id: ep.id }, 'RI');
  res.json({
    ranap,
    message: `Kepulangan ${ep.namaPasien} dicatat (LOS ${ep.lamaDirawatLos} hr)${dischargedBabies > 0 ? ` beserta ${dischargedBabies} Bayi Rawat Gabung` : ''}. Bed masuk CLEANING.`,
  });
});

app.delete('/api/ranap/episodes/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRanap(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit Rawat Inap atau Super Admin yang dapat menghapus episode.' });
    return;
  }
  const ranap = ensureRanapState();
  const idx = ranap.episodes.findIndex((e) => e.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Episode tidak ditemukan.' });
    return;
  }
  const [removed] = ranap.episodes.splice(idx, 1);
  if (removed.statusRawat === 'DIRAWAT') {
    const bed = ranap.beds.find((b) => b.id === removed.bedId);
    if (bed) {
      bed.statusBed = 'READY';
      bed.activeEpisodeId = undefined;
      bed.catatanBed = '';
      bed.updatedAt = new Date().toISOString();
    }
  }
  saveState(state);
  pushAudit(user, 'DELETE', 'ranap_episodes', removed.id, 'RI', `Menghapus episode ${removed.id} (${removed.namaPasien})`, removed as unknown as Record<string, unknown>, null);
  broadcastEvent('ranap:updated', { action: 'episode_deleted', id: removed.id }, 'RI');
  res.json({ ranap, message: 'Episode berhasil dihapus.' });
});

app.post('/api/ranap/census', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRanap(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mengonfirmasi sensus shift.' });
    return;
  }
  const ranap = ensureRanapState();
  const body = req.body || {};
  const tanggal = normalizeIsoDate(String(body.tanggal || getTodayWibIso()));
  const kodeZona = (String(body.kodeZona || 'Z01') in RANAP_ZONE_MAP ? String(body.kodeZona) : 'Z01') as RanapZoneCode;
  if (!canWriteRanapZone(user, kodeZona)) {
    res.status(403).json({ error: `Akses ditolak: Anda hanya dapat mengonfirmasi sensus shift untuk zona milik Anda.` });
    return;
  }
  const sif = (body.sif === 'SIF 2' || body.sif === 'SIF 3' ? body.sif : 'SIF 1') as ShiftCode;
  const id = `SNS-${tanggal}-${kodeZona}-${sif.replace(/\s+/g, '')}`;
  const entry: RanapShiftCensus = {
    id,
    tanggal,
    periodeBulan: tanggal.slice(0, 7),
    periodeTriwulan: getQuarterFromIso(tanggal),
    tahun: Number(tanggal.slice(0, 4)),
    kodeZona,
    namaZona: RANAP_ZONE_MAP[kodeZona].nama,
    sif,
    petugasPj: String(body.petugasPj || user.namaLengkap),
    pasienAwal: Math.max(0, Number(body.pasienAwal || 0)),
    pasienMasuk: Math.max(0, Number(body.pasienMasuk || 0)),
    pindahMasuk: Math.max(0, Number(body.pindahMasuk || 0)),
    pulangHidup: Math.max(0, Number(body.pulangHidup || 0)),
    pulangAps: Math.max(0, Number(body.pulangAps || 0)),
    dirujuk: Math.max(0, Number(body.dirujuk || 0)),
    meninggalKurang48: Math.max(0, Number(body.meninggalKurang48 || 0)),
    meninggalLebih48: Math.max(0, Number(body.meninggalLebih48 || 0)),
    pindahKeluar: Math.max(0, Number(body.pindahKeluar || 0)),
    pasienSisaAkhir: Math.max(0, Number(body.pasienSisaAkhir || 0)),
    nihilMutasi: Boolean(body.nihilMutasi),
    statusKonfirmasi: 'Terkonfirmasi',
    catatanOperan: String(body.catatanOperan || '').trim(),
    timestampKonfirmasi: new Date().toISOString(),
  };
  const existingIdx = ranap.census.findIndex((c) => c.id === id);
  if (existingIdx >= 0) ranap.census[existingIdx] = entry;
  else ranap.census.unshift(entry);
  saveState(state);
  pushAudit(user, 'UPDATE', 'ranap_shift_census', id, 'RI', `Konfirmasi sensus ${entry.namaZona} ${tanggal} ${sif}`, null, entry as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'census_updated', id }, 'RI');
  res.json({ ranap, entry, message: `Sensus ${entry.namaZona} ${sif} berhasil dikonfirmasi.` });
});

app.put('/api/ranap/settings', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditRanapTargets(user)) {
    res.status(403).json({ error: 'Hanya Manajemen, Super Admin, atau Kepala Unit Rawat Inap yang dapat mengubah target.' });
    return;
  }
  const ranap = ensureRanapState();
  const b = req.body || {};
  ranap.settings = {
    borMin: Number(b.borMin ?? ranap.settings.borMin ?? DEFAULT_RANAP_SETTINGS.borMin),
    borMax: Number(b.borMax ?? ranap.settings.borMax ?? DEFAULT_RANAP_SETTINGS.borMax),
    alosMin: Number(b.alosMin ?? ranap.settings.alosMin ?? DEFAULT_RANAP_SETTINGS.alosMin),
    alosMax: Number(b.alosMax ?? ranap.settings.alosMax ?? DEFAULT_RANAP_SETTINGS.alosMax),
    toiMin: Number(b.toiMin ?? ranap.settings.toiMin ?? DEFAULT_RANAP_SETTINGS.toiMin),
    toiMax: Number(b.toiMax ?? ranap.settings.toiMax ?? DEFAULT_RANAP_SETTINGS.toiMax),
    btoMinThn: Number(b.btoMinThn ?? ranap.settings.btoMinThn ?? DEFAULT_RANAP_SETTINGS.btoMinThn),
    btoMaxThn: Number(b.btoMaxThn ?? ranap.settings.btoMaxThn ?? DEFAULT_RANAP_SETTINGS.btoMaxThn),
    ndrMaxPermil: Number(b.ndrMaxPermil ?? ranap.settings.ndrMaxPermil ?? DEFAULT_RANAP_SETTINGS.ndrMaxPermil),
    gdrMaxPermil: Number(b.gdrMaxPermil ?? ranap.settings.gdrMaxPermil ?? DEFAULT_RANAP_SETTINGS.gdrMaxPermil),
    targetAsesmen24J: Number(b.targetAsesmen24J ?? ranap.settings.targetAsesmen24J),
    targetVisite: Number(b.targetVisite ?? ranap.settings.targetVisite),
    targetJatuh: Number(b.targetJatuh ?? ranap.settings.targetJatuh),
    targetIdentifikasi: Number(b.targetIdentifikasi ?? ranap.settings.targetIdentifikasi),
    targetApsMax: Number(b.targetApsMax ?? ranap.settings.targetApsMax),
    targetHaisMax: Number(b.targetHaisMax ?? ranap.settings.targetHaisMax),
    targetTransferMenit: Number(b.targetTransferMenit ?? ranap.settings.targetTransferMenit),
    targetPulangMenit: Number(b.targetPulangMenit ?? ranap.settings.targetPulangMenit),
  };
  saveState(state);
  pushAudit(user, 'UPDATE', 'ranap_settings', 'DEFAULT', 'RI', 'Memperbarui target efisiensi & mutu Rawat Inap', null, ranap.settings as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'settings_updated' }, 'RI');
  res.json({ ranap, message: 'Pengaturan target efisiensi & mutu Rawat Inap tersimpan.' });
});

// --- BAYI RAWAT GABUNG (NON-BOR KEMENKES) ---
app.post('/api/ranap/bayi', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRanap(user)) {
    res.status(403).json({ error: 'Hanya petugas Rawat Inap atau Super Admin yang dapat mencatat Bayi Rawat Gabung.' });
    return;
  }
  const ranap = ensureRanapState();
  const b = req.body || {};
  const episodeIbuId = String(b.episodeIbuId || '').trim();
  const mother = ranap.episodes.find((e) => e.id === episodeIbuId);
  if (!mother) {
    res.status(404).json({ error: 'Episode Ibu tidak ditemukan.' });
    return;
  }
  if (!canWriteRanapZone(user, mother.kodeZona)) {
    res.status(403).json({ error: `Akses ditolak: Anda hanya dapat mencatat Bayi Rawat Gabung di zona Anda (${mother.namaZona}).` });
    return;
  }
  const namaBayi = String(b.namaBayi || '').trim();
  if (!namaBayi) {
    res.status(400).json({ error: 'Nama Bayi wajib diisi.' });
    return;
  }
  const nowIso = new Date().toISOString();
  const existingId = String(b.id || '').trim();
  const existing = existingId ? ranap.bayiRawatGabung.find((x) => x.id === existingId) : undefined;
  const tglLahir = normalizeIsoDate(String(b.tglLahir || mother.tglMasuk || getTodayWibIso()));
  const validStatuses: RanapBayiStatus[] = ['RAWAT_GABUNG', 'PULANG_BERSAMA_IBU', 'PINDAH_PERINA', 'PINDAH_NICU', 'DIRUJUK', 'MENINGGAL'];
  const statusBayi: RanapBayiStatus = validStatuses.includes(b.statusBayi) ? b.statusBayi : (existing?.statusBayi || 'RAWAT_GABUNG');
  const tglKeluar = statusBayi === 'RAWAT_GABUNG' ? '' : normalizeIsoDate(String(b.tglKeluar || getTodayWibIso()));
  const jamKeluar = statusBayi === 'RAWAT_GABUNG' ? '' : String(b.jamKeluar || getCurrentWibTime()).slice(0, 5);

  if (existing) {
    const oldSnap = { ...existing };
    existing.noRmBayi = String(b.noRmBayi ?? existing.noRmBayi).trim();
    existing.namaBayi = namaBayi;
    existing.jenisKelamin = b.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki';
    existing.tglLahir = tglLahir;
    existing.jamLahir = String(b.jamLahir ?? existing.jamLahir).slice(0, 5);
    existing.tglGabung = normalizeIsoDate(String(b.tglGabung || existing.tglGabung || tglLahir));
    existing.jamGabung = String(b.jamGabung || existing.jamGabung || existing.jamLahir).slice(0, 5);
    existing.beratLahirGram = b.beratLahirGram !== '' && b.beratLahirGram != null ? Math.max(300, Number(b.beratLahirGram)) : existing.beratLahirGram;
    existing.caraLahir = String(b.caraLahir || existing.caraLahir || 'Normal / Spontan');
    existing.dpjpAnak = String(b.dpjpAnak ?? existing.dpjpAnak).trim();
    existing.statusBayi = statusBayi;
    existing.tglKeluar = tglKeluar;
    existing.jamKeluar = jamKeluar;
    existing.alasanStatus = String(b.alasanStatus ?? existing.alasanStatus).trim();
    existing.catatanKlinis = String(b.catatanKlinis ?? existing.catatanKlinis).trim();
    existing.updatedAt = nowIso;
    saveState(state);
    pushAudit(user, 'UPDATE', 'ranap_bayi_rawat_gabung', existing.id, 'RI', `Memperbarui Bayi RG ${existing.namaBayi} (${existing.statusBayi})`, oldSnap as unknown as Record<string, unknown>, existing as unknown as Record<string, unknown>);
    broadcastEvent('ranap:updated', { action: 'bayi_updated', id: existing.id }, 'RI');
    res.json({ ranap, bayi: existing, message: `Data Bayi Rawat Gabung ${existing.namaBayi} diperbarui.` });
    return;
  }

  const jamLahirVal = String(b.jamLahir || getCurrentWibTime()).slice(0, 5);
  const newBayi: RanapBayiRawatGabung = {
    id: `BRG-${tglLahir.slice(0, 4)}-${String(ranap.bayiRawatGabung.length + 1).padStart(4, '0')}-${Date.now().toString(36).slice(-2).toUpperCase()}`,
    episodeIbuId: mother.id,
    noRmIbu: mother.noRm,
    namaIbu: mother.namaPasien,
    kodeZona: mother.kodeZona,
    namaZona: mother.namaZona,
    noKamar: mother.noKamar,
    noBed: mother.noBed,
    noRmBayi: String(b.noRmBayi || '').trim(),
    namaBayi,
    jenisKelamin: b.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
    tglLahir,
    jamLahir: jamLahirVal,
    tglGabung: normalizeIsoDate(String(b.tglGabung || tglLahir)),
    jamGabung: String(b.jamGabung || jamLahirVal).slice(0, 5),
    beratLahirGram: b.beratLahirGram !== '' && b.beratLahirGram != null ? Math.max(300, Number(b.beratLahirGram)) : 3000,
    caraLahir: String(b.caraLahir || 'Normal / Spontan'),
    dpjpAnak: String(b.dpjpAnak || '').trim(),
    statusBayi,
    tglKeluar,
    jamKeluar,
    alasanStatus: String(b.alasanStatus || '').trim(),
    catatanKlinis: String(b.catatanKlinis || '').trim(),
    petugasInput: user.namaLengkap,
    timestampInput: nowIso,
    updatedAt: nowIso,
  };
  ranap.bayiRawatGabung.unshift(newBayi);
  saveState(state);
  pushAudit(user, 'INSERT', 'ranap_bayi_rawat_gabung', newBayi.id, 'RI', `Mencatat Bayi RG ${newBayi.namaBayi} pada Ibu ${mother.namaPasien} (${mother.noKamar} ${mother.noBed})`, null, newBayi as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'bayi_created', id: newBayi.id }, 'RI');
  res.status(201).json({ ranap, bayi: newBayi, message: `Bayi Rawat Gabung ${newBayi.namaBayi} berhasil dicatat (Non-BOR).` });
});

app.patch('/api/ranap/bayi/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRanap(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin memperbarui status Bayi Rawat Gabung.' });
    return;
  }
  const ranap = ensureRanapState();
  const bayi = ranap.bayiRawatGabung.find((x) => x.id === req.params.id);
  if (!bayi) {
    res.status(404).json({ error: 'Data Bayi Rawat Gabung tidak ditemukan.' });
    return;
  }
  if (!canWriteRanapZone(user, bayi.kodeZona)) {
    res.status(403).json({ error: `Akses ditolak: Anda hanya dapat mengubah status Bayi RG di zona Anda (${bayi.namaZona}).` });
    return;
  }
  const b = req.body || {};
  const validStatuses: RanapBayiStatus[] = ['RAWAT_GABUNG', 'PULANG_BERSAMA_IBU', 'PINDAH_PERINA', 'PINDAH_NICU', 'DIRUJUK', 'MENINGGAL'];
  const statusBayi: RanapBayiStatus = validStatuses.includes(b.statusBayi) ? b.statusBayi : bayi.statusBayi;
  const oldSnap = { ...bayi };
  bayi.statusBayi = statusBayi;
  bayi.tglKeluar = statusBayi === 'RAWAT_GABUNG' ? '' : normalizeIsoDate(String(b.tglKeluar || getTodayWibIso()));
  bayi.jamKeluar = statusBayi === 'RAWAT_GABUNG' ? '' : String(b.jamKeluar || getCurrentWibTime()).slice(0, 5);
  bayi.alasanStatus = String(b.alasanStatus ?? bayi.alasanStatus).trim();
  if (b.catatanKlinis !== undefined) bayi.catatanKlinis = String(b.catatanKlinis).trim();
  bayi.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'UPDATE', 'ranap_bayi_rawat_gabung', bayi.id, 'RI', `Status Bayi RG ${bayi.namaBayi} -> ${statusBayi}`, oldSnap as unknown as Record<string, unknown>, bayi as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'bayi_status_updated', id: bayi.id }, 'RI');
  res.json({ ranap, bayi, message: `Status ${bayi.namaBayi} diubah ke ${statusBayi}.` });
});

app.delete('/api/ranap/bayi/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRanap(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit Rawat Inap atau Super Admin yang dapat menghapus data Bayi Rawat Gabung.' });
    return;
  }
  const ranap = ensureRanapState();
  const idx = ranap.bayiRawatGabung.findIndex((x) => x.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data Bayi Rawat Gabung tidak ditemukan.' });
    return;
  }
  const [removed] = ranap.bayiRawatGabung.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'ranap_bayi_rawat_gabung', removed.id, 'RI', `Menghapus data Bayi RG ${removed.namaBayi}`, removed as unknown as Record<string, unknown>, null);
  broadcastEvent('ranap:updated', { action: 'bayi_deleted', id: removed.id }, 'RI');
  res.json({ ranap, message: 'Data Bayi Rawat Gabung dihapus.' });
});

// --- CRUD MASTER BED RAWAT INAP ---
app.post('/api/ranap/beds', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRanapMasters(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit Rawat Inap, Manajemen, atau Super Admin yang dapat menambah Master Bed.' });
    return;
  }
  const ranap = ensureRanapState();
  const b = req.body || {};
  const kodeZona = (String(b.kodeZona || 'Z01') in RANAP_ZONE_MAP ? String(b.kodeZona) : 'Z01') as RanapZoneCode;
  const zoneMeta = RANAP_ZONE_MAP[kodeZona];
  const noKamar = String(b.noKamar || '').trim();
  const noBed = String(b.noBed || '').trim();
  if (!noKamar || !noBed) {
    res.status(400).json({ error: 'Nomor Kamar dan Nomor Bed wajib diisi.' });
    return;
  }
  const validClasses: RanapBed['kelas'][] = ['VVIP', 'VIP', 'Kelas 1', 'Kelas 2', 'Kelas 3', 'ISO'];
  const kelas: RanapBed['kelas'] = validClasses.includes(b.kelas) ? b.kelas : 'Kelas 3';
  const duplicate = ranap.beds.find(
    (x) => x.kodeZona === kodeZona && x.noKamar.toLowerCase() === noKamar.toLowerCase() && x.noBed.toLowerCase() === noBed.toLowerCase()
  );
  if (duplicate) {
    res.status(409).json({ error: `Bed ${noKamar} · ${noBed} sudah terdaftar di ${zoneMeta.nama}.` });
    return;
  }
  const slug = `${kodeZona}-${noKamar.replace(/[^A-Za-z0-9]/g, '').toUpperCase()}-${noBed.replace(/[^A-Za-z0-9]/g, '').toUpperCase()}`;
  const uniqueId = ranap.beds.some((x) => x.id === slug) ? `${slug}-${Date.now().toString(36).slice(-3).toUpperCase()}` : slug;
  const nowIso = new Date().toISOString();
  const newBed: RanapBed = {
    id: uniqueId,
    kodeBed: uniqueId,
    kodeZona,
    namaZona: zoneMeta.nama,
    lantai: zoneMeta.lantai,
    peruntukan: zoneMeta.peruntukan,
    noKamar,
    noBed,
    kelas,
    statusBed: 'READY',
    catatanBed: String(b.catatanBed || '').trim().slice(0, 200),
    updatedAt: nowIso,
  };
  ranap.beds.push(newBed);
  saveState(state);
  pushAudit(user, 'INSERT', 'ranap_beds', newBed.id, 'RI', `Menambah Master Bed ${newBed.namaZona} ${newBed.noKamar} ${newBed.noBed} (${newBed.kelas})`, null, newBed as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'bed_created', id: newBed.id }, 'RI');
  res.status(201).json({ ranap, bed: newBed, message: `Bed ${newBed.noKamar} · ${newBed.noBed} ditambahkan ke ${newBed.namaZona}.` });
});

app.put('/api/ranap/beds/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRanapMasters(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit Rawat Inap, Manajemen, atau Super Admin yang dapat mengubah Master Bed.' });
    return;
  }
  const ranap = ensureRanapState();
  const bed = ranap.beds.find((x) => x.id === req.params.id);
  if (!bed) {
    res.status(404).json({ error: 'Tempat tidur tidak ditemukan.' });
    return;
  }
  const b = req.body || {};
  const kodeZona = (String(b.kodeZona || bed.kodeZona) in RANAP_ZONE_MAP ? String(b.kodeZona || bed.kodeZona) : bed.kodeZona) as RanapZoneCode;
  const zoneMeta = RANAP_ZONE_MAP[kodeZona];
  const noKamar = String(b.noKamar ?? bed.noKamar).trim();
  const noBed = String(b.noBed ?? bed.noBed).trim();
  if (!noKamar || !noBed) {
    res.status(400).json({ error: 'Nomor Kamar dan Nomor Bed wajib diisi.' });
    return;
  }
  const validClasses: RanapBed['kelas'][] = ['VVIP', 'VIP', 'Kelas 1', 'Kelas 2', 'Kelas 3', 'ISO'];
  const kelas: RanapBed['kelas'] = validClasses.includes(b.kelas) ? b.kelas : bed.kelas;
  const oldSnap = { ...bed };
  const nowIso = new Date().toISOString();
  bed.kodeZona = kodeZona;
  bed.namaZona = zoneMeta.nama;
  bed.lantai = zoneMeta.lantai;
  bed.peruntukan = zoneMeta.peruntukan;
  bed.noKamar = noKamar;
  bed.noBed = noBed;
  bed.kelas = kelas;
  if (b.catatanBed !== undefined) bed.catatanBed = String(b.catatanBed).trim().slice(0, 200);
  bed.updatedAt = nowIso;

  // Sync active episode & attached Bayi RG if bed is currently OCCUPIED
  if (bed.activeEpisodeId) {
    const activeEp = ranap.episodes.find((e) => e.id === bed.activeEpisodeId);
    if (activeEp) {
      activeEp.kodeZona = kodeZona;
      activeEp.namaZona = zoneMeta.nama;
      activeEp.noKamar = noKamar;
      activeEp.noBed = noBed;
      activeEp.kelasPerawatan = kelas;
      activeEp.updatedAt = nowIso;
      ranap.bayiRawatGabung.forEach((baby) => {
        if (baby.episodeIbuId === activeEp.id && baby.statusBayi === 'RAWAT_GABUNG') {
          baby.kodeZona = kodeZona;
          baby.namaZona = zoneMeta.nama;
          baby.noKamar = noKamar;
          baby.noBed = noBed;
          baby.updatedAt = nowIso;
        }
      });
    }
  }

  saveState(state);
  pushAudit(user, 'UPDATE', 'ranap_beds', bed.id, 'RI', `Mengubah Master Bed ${bed.id} -> ${bed.namaZona} ${bed.noKamar} ${bed.noBed} (${bed.kelas})`, oldSnap as unknown as Record<string, unknown>, bed as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'bed_master_updated', id: bed.id }, 'RI');
  res.json({ ranap, bed, message: `Master Bed ${bed.noKamar} · ${bed.noBed} berhasil diperbarui.` });
});

app.delete('/api/ranap/beds/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRanapMasters(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit Rawat Inap, Manajemen, atau Super Admin yang dapat menghapus Master Bed.' });
    return;
  }
  const ranap = ensureRanapState();
  const idx = ranap.beds.findIndex((x) => x.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Tempat tidur tidak ditemukan.' });
    return;
  }
  const bed = ranap.beds[idx];
  if (bed.statusBed === 'OCCUPIED' || bed.activeEpisodeId) {
    res.status(409).json({ error: 'Bed sedang terisi pasien (OCCUPIED). Mutasikan atau pulangkan pasien terlebih dahulu sebelum menghapus bed.' });
    return;
  }
  ranap.beds.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'ranap_beds', bed.id, 'RI', `Menghapus Master Bed ${bed.namaZona} ${bed.noKamar} ${bed.noBed}`, bed as unknown as Record<string, unknown>, null);
  broadcastEvent('ranap:updated', { action: 'bed_deleted', id: bed.id }, 'RI');
  res.json({ ranap, message: `Bed ${bed.noKamar} · ${bed.noBed} berhasil dihapus.` });
});

// --- CRUD MASTER REFERENSI RAWAT INAP ---
app.put('/api/ranap/references', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRanapMasters(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit Rawat Inap, Manajemen, atau Super Admin yang dapat mengubah referensi Rawat Inap.' });
    return;
  }
  const ranap = ensureRanapState();
  const b = req.body || {};
  const sanitizeList = (arr: unknown, fallback: string[]) => {
    if (!Array.isArray(arr)) return fallback;
    const cleaned = Array.from(new Set(arr.map((v) => String(v || '').trim()).filter(Boolean)));
    return cleaned.length > 0 ? cleaned : fallback;
  };
  ranap.references = {
    ...ranap.references,
    jaminan: sanitizeList(b.jaminan, ranap.references.jaminan),
    asalMasuk: sanitizeList(b.asalMasuk, ranap.references.asalMasuk),
    caraKeluar: sanitizeList(b.caraKeluar, ranap.references.caraKeluar),
  };
  saveState(state);
  pushAudit(user, 'UPDATE', 'ranap_references', 'DEFAULT', 'RI', 'Memperbarui daftar referensi Jaminan, Asal Masuk, dan Cara Keluar Rawat Inap', null, ranap.references as unknown as Record<string, unknown>);
  broadcastEvent('ranap:updated', { action: 'references_updated' }, 'RI');
  res.json({ ranap, message: 'Referensi Rawat Inap berhasil disimpan.' });
});

// --- ASUHAN KEBIDANAN & 5 KINERJA ZONA FATMAWATI (Z01) ---
app.post('/api/ranap/fatmawati-asuhan', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRanapZone(user, 'Z01')) {
    res.status(403).json({
      error: 'Hanya Super Admin, Kepala Unit Rawat Inap, atau Koordinator Zona Fatmawati (Z01) yang dapat mencatat Asuhan Kebidanan.',
    });
    return;
  }
  const ranap = ensureRanapState();
  const list = Array.isArray(ranap.asuhanFatmawati) ? ranap.asuhanFatmawati : [];
  ranap.asuhanFatmawati = list;
  const b = req.body || {};
  const today = getFatmawatiWibToday();
  const tanggal = String(b.tanggal || today).slice(0, 10);
  const tahun = Number(tanggal.slice(0, 4)) || Number(today.slice(0, 4));
  const periodeBulan = tanggal.slice(0, 7);
  const validJenis = ['HAMIL', 'NIFAS', 'BAYI_SEHAT'] as const;
  const jenisRaw = String(b.jenisAsuhan || 'NIFAS');
  const jenisAsuhan = (validJenis as readonly string[]).includes(jenisRaw)
    ? (jenisRaw as (typeof validJenis)[number])
    : 'NIFAS';
  const validStatus = ['PEMANTAUAN', 'SELESAI', 'DIRUJUK'] as const;
  const statusRaw = String(b.statusAsuhan || 'PEMANTAUAN');
  const statusAsuhan = (validStatus as readonly string[]).includes(statusRaw)
    ? (statusRaw as (typeof validStatus)[number])
    : 'PEMANTAUAN';
  const statusKondisi =
    jenisAsuhan === 'NIFAS' && String(b.statusKondisi || 'NORMAL') === 'DENGAN_PENYULIT'
      ? ('DENGAN_PENYULIT' as const)
      : ('NORMAL' as const);
  const validShifts = ['SIF 1', 'SIF 2', 'SIF 3'] as const;
  const shiftRaw = String(b.shift || 'SIF 1');
  const shift = (validShifts as readonly string[]).includes(shiftRaw)
    ? (shiftRaw as (typeof validShifts)[number])
    : 'SIF 1';
  const kbPascaNifas: 'Ya' | 'Tidak' =
    jenisAsuhan === 'NIFAS' && String(b.kbPascaNifas || 'Tidak') === 'Ya' ? 'Ya' : 'Tidak';
  const metodeKb = kbPascaNifas === 'Ya' ? String(b.metodeKb || 'Konseling Saja').trim() : '';

  const rawId = String(b.idAsuhan || '').trim();
  const existingIdx = rawId ? list.findIndex((r) => r.idAsuhan === rawId) : -1;
  const existing = existingIdx >= 0 ? list[existingIdx] : null;
  const idAsuhan =
    rawId ||
    generateFatmawatiSeqId(
      list.map((r) => r.idAsuhan),
      tahun
    );

  const checklistInput = b.checklist && typeof b.checklist === 'object' ? (b.checklist as Record<string, unknown>) : {};
  const checklist: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(checklistInput)) checklist[k] = Boolean(v);

  const paramInput =
    b.parameterKhusus && typeof b.parameterKhusus === 'object' ? (b.parameterKhusus as Record<string, unknown>) : {};
  const parameterKhusus: Record<string, string> = {};
  for (const [k, v] of Object.entries(paramInput)) parameterKhusus[k] = String(v ?? '').trim();

  const namaPasien = String(b.namaPasien ?? existing?.namaPasien ?? '').trim();
  if (!namaPasien) {
    res.status(400).json({ error: 'Nama pasien wajib diisi.' });
    return;
  }

  const record = {
    idAsuhan,
    timestampInput: existing?.timestampInput || new Date().toISOString(),
    tanggal,
    jam: String(b.jam || existing?.jam || getCurrentWibTime()).slice(0, 5),
    periodeBulan,
    tahun,
    shift,
    jenisAsuhan,
    statusAsuhan,
    statusKondisi,
    kbPascaNifas,
    metodeKb,
    linkedEpisodeId: String(b.linkedEpisodeId ?? existing?.linkedEpisodeId ?? '').trim(),
    linkedBayiId: String(b.linkedBayiId ?? existing?.linkedBayiId ?? '').trim(),
    noKamar: String(b.noKamar ?? existing?.noKamar ?? '').trim(),
    noBed: String(b.noBed ?? existing?.noBed ?? '').trim(),
    noRm: String(b.noRm ?? existing?.noRm ?? '').trim(),
    namaPasien,
    bidanPenanggungJawab:
      String(b.bidanPenanggungJawab ?? existing?.bidanPenanggungJawab ?? user.namaLengkap ?? '').trim() ||
      'Bidan Fatmawati',
    tdSistolik: String(b.tdSistolik ?? existing?.tdSistolik ?? '').trim(),
    tdDiastolik: String(b.tdDiastolik ?? existing?.tdDiastolik ?? '').trim(),
    nadi: String(b.nadi ?? existing?.nadi ?? '').trim(),
    suhu: String(b.suhu ?? existing?.suhu ?? '').trim(),
    rr: String(b.rr ?? existing?.rr ?? '').trim(),
    parameterKhusus,
    soapS: String(b.soapS ?? existing?.soapS ?? '').trim(),
    soapO: String(b.soapO ?? existing?.soapO ?? '').trim(),
    soapA: String(b.soapA ?? existing?.soapA ?? '').trim(),
    soapP: String(b.soapP ?? existing?.soapP ?? '').trim(),
    checklist,
    catatanTambahan: String(b.catatanTambahan ?? existing?.catatanTambahan ?? '').trim(),
  };

  if (existingIdx >= 0) list[existingIdx] = record;
  else list.unshift(record);
  saveState(state);
  pushAudit(
    user,
    existing ? 'UPDATE' : 'INSERT',
    'ranap_fatmawati_asuhan',
    record.idAsuhan,
    'RI',
    `${existing ? 'Memperbarui' : 'Mencatat'} Asuhan Fatmawati ${record.jenisAsuhan} (${record.idAsuhan})`,
    existing as unknown as Record<string, unknown> | null,
    record as unknown as Record<string, unknown>
  );
  broadcastEvent('ranap:updated', { action: 'fatmawati_asuhan_saved', id: record.idAsuhan }, 'RI');
  res.json({
    record,
    ranap,
    message: existing ? 'Asuhan Kebidanan Fatmawati diperbarui.' : 'Asuhan Kebidanan Fatmawati tersimpan.',
  });
});

app.delete('/api/ranap/fatmawati-asuhan/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRanapEpisode(user)) {
    res.status(403).json({ error: 'Hanya Super Admin atau Kepala Unit Rawat Inap yang dapat menghapus Asuhan Fatmawati.' });
    return;
  }
  const ranap = ensureRanapState();
  const list = Array.isArray(ranap.asuhanFatmawati) ? ranap.asuhanFatmawati : [];
  const idx = list.findIndex((r) => r.idAsuhan === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Catatan Asuhan Kebidanan Fatmawati tidak ditemukan.' });
    return;
  }
  const [removed] = list.splice(idx, 1);
  ranap.asuhanFatmawati = list;
  saveState(state);
  pushAudit(
    user,
    'DELETE',
    'ranap_fatmawati_asuhan',
    removed.idAsuhan,
    'RI',
    `Menghapus Asuhan Fatmawati ${removed.idAsuhan}`,
    removed as unknown as Record<string, unknown>,
    null
  );
  broadcastEvent('ranap:updated', { action: 'fatmawati_asuhan_deleted', id: removed.idAsuhan }, 'RI');
  res.json({ ranap, message: 'Catatan Asuhan Kebidanan Fatmawati dihapus.' });
});

app.put('/api/ranap/fatmawati-targets', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditRanapTargets(user)) {
    res.status(403).json({
      error: 'Hanya Super Admin, Manajemen, atau Kepala Unit Rawat Inap yang dapat mengatur target Kinerja Fatmawati.',
    });
    return;
  }
  const ranap = ensureRanapState();
  const b = req.body || {};
  const nextTargets: Record<string, number | null> = { ...(ranap.fatmawatiTargets || {}) };
  for (const def of FATMAWATI_KINERJA_DEFS) {
    if (b[def.key] !== undefined) {
      const val = b[def.key];
      if (val === null || val === '' || val === undefined) {
        nextTargets[def.key] = null;
      } else {
        const n = Number(val);
        nextTargets[def.key] = Number.isFinite(n) && n > 0 ? Math.round(n) : null;
      }
    }
  }
  ranap.fatmawatiTargets = nextTargets;
  saveState(state);
  pushAudit(
    user,
    'UPDATE',
    'ranap_fatmawati_targets',
    'Z01',
    'RI',
    'Memperbarui target bulanan 5 Kinerja Zona Fatmawati',
    null,
    nextTargets
  );
  broadcastEvent('ranap:updated', { action: 'fatmawati_targets_updated' }, 'RI');
  res.json({ ranap, message: 'Target bulanan 5 Kinerja Fatmawati tersimpan.' });
});

// ===================== INSTALASI GAWAT DARURAT & PONEK (FLOWTRACK) =====================
let reconcilingIgdPonek = false;
function reconcileIgdPonekSafe(): void {
  if (reconcilingIgdPonek) return;
  reconcilingIgdPonek = true;
  try {
    let dirty = false;
    if (!state.igd || !Array.isArray(state.igd.beds) || !Array.isArray(state.igd.staff) || !Array.isArray(state.igd.patients)) {
      state.igd = createInitialIgdSeed();
      dirty = true;
    }
    if (!state.ponek || hasLegacyPonekVkBeds(state.ponek)) {
      state.ponek = createInitialPonekSeed();
      state.igd.patients = state.igd.patients.filter((p) => p.zone !== 'PONEK');
      dirty = true;
    }
    if (reconcilePonekAndIgdStates(state.igd, state.ponek) || dirty) {
      saveState(state);
    }
  } finally {
    reconcilingIgdPonek = false;
  }
}

function ensureIgdState(): IgdStateBundle {
  if (!state.igd || !Array.isArray(state.igd.beds) || !Array.isArray(state.igd.staff) || !Array.isArray(state.igd.patients)) {
    state.igd = createInitialIgdSeed();
    ensureStandardPonekBedsInIgd(state.igd.beds);
    saveState(state);
  } else if (ensureStandardPonekBedsInIgd(state.igd.beds)) {
    state.igd.patients = state.igd.patients.filter(
      (p) => !(p.zone === 'PONEK' && p.bedNumber.toUpperCase() !== 'PNK-01' && p.bedNumber.toUpperCase() !== 'TRIASE')
    );
    saveState(state);
  }
  reconcileIgdPonekSafe();
  return state.igd;
}

function buildIgdBootstrapResponse() {
  const igd = ensureIgdState();
  return {
    beds: igd.beds,
    staff: igd.staff,
    patients: igd.patients,
    serverTime: new Date().toISOString(),
  };
}

app.get('/api/public/igd-tv', (_req, res) => {
  const igd = ensureIgdState();
  res.json(buildIgdPublicTvPayload(igd.patients, igd.beds.length));
});

app.get('/api/igd/bootstrap', requireAuth, (req: AuthedRequest, res) => {
  if (!canAccessIgdModule(req.user!)) {
    res.status(403).json({ error: 'Akses terbatas untuk IGD, PONEK/VK, Rawat Inap, ICU, IBS, dan Manajemen.' });
    return;
  }
  res.json(buildIgdBootstrapResponse());
});

app.post('/api/igd/patients', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteIgd(user)) {
    res.status(403).json({ error: 'Hanya petugas IGD, Bidan PONEK, Manajemen, atau Super Admin yang dapat mendaftarkan pasien.' });
    return;
  }
  const igd = ensureIgdState();
  const b = req.body || {};
  const nowIso = new Date().toISOString();
  const name = String(b.name || '').trim();
  const mrNumber = String(b.mrNumber || '').trim();
  if (!name || !mrNumber) {
    res.status(400).json({ error: 'No. RM dan Nama Lengkap pasien wajib diisi.' });
    return;
  }
  const zone: IgdZoneCode = String(b.zone || 'KUNING_MEDIK') in IGD_ZONE_MAP
    ? (String(b.zone) as IgdZoneCode)
    : 'KUNING_MEDIK';
  const triage = ['MERAH', 'KUNING', 'HIJAU', 'HITAM'].includes(String(b.triage))
    ? (String(b.triage) as IgdPatient['triage'])
    : 'KUNING';
  const bedNumber = String(b.bedNumber || '').trim().toUpperCase();
  if (bedNumber && igd.patients.some((p) => p.flowStage !== 'COMPLETED' && p.bedNumber.toUpperCase() === bedNumber)) {
    res.status(409).json({ error: `Bed ${bedNumber} sedang ditempati pasien aktif. Pilih bed kosong lain.` });
    return;
  }
  const nextNum = igd.patients.reduce((max, p) => {
    const m = String(p.id).match(/(\d+)$/);
    return Math.max(max, m ? Number(m[1]) : 1000);
  }, 1000) + 1;
  const arrivalAt = b.timestamps?.arrivalAt || nowIso;
  const triageAt = b.timestamps?.triageAt || nowIso;
  const patient: IgdPatient = {
    id: `IGD-${nextNum}`,
    mrNumber,
    name,
    age: Math.max(0, Math.min(130, Number(b.age || 0))),
    gender: b.gender === 'P' ? 'P' : 'L',
    arrivalMode: String(b.arrivalMode || 'Datang Sendiri'),
    chiefComplaint: String(b.chiefComplaint || '').trim(),
    kodeIcd10: String(b.kodeIcd10 || '').trim(),
    workingDiagnosis: String(b.workingDiagnosis || '').trim(),
    triage,
    zone,
    bedNumber: bedNumber || 'TRIASE',
    doctorInCharge: String(b.doctorInCharge || '').trim(),
    nurseInCharge: String(b.nurseInCharge || '').trim(),
    flowStage: b.flowStage || 'TRIAGED',
    timestamps: {
      arrivalAt,
      triageAt,
      doctorSeenAt: b.timestamps?.doctorSeenAt || '',
      diagnosticOrderAt: b.timestamps?.diagnosticOrderAt || '',
      diagnosticResultAt: b.timestamps?.diagnosticResultAt || '',
      consultRequestedAt: b.timestamps?.consultRequestedAt || '',
      consultAnsweredAt: b.timestamps?.consultAnsweredAt || '',
      decisionAt: b.timestamps?.decisionAt || '',
      departureAt: b.timestamps?.departureAt || '',
    },
    supportServices: {
      lab: { status: b.supportServices?.lab?.status || 'NONE', note: String(b.supportServices?.lab?.note || ''), updatedAt: b.supportServices?.lab?.updatedAt || '' },
      radiology: { status: b.supportServices?.radiology?.status || 'NONE', note: String(b.supportServices?.radiology?.note || ''), updatedAt: b.supportServices?.radiology?.updatedAt || '' },
      pharmacy: { status: b.supportServices?.pharmacy?.status || 'NONE', note: String(b.supportServices?.pharmacy?.note || ''), updatedAt: b.supportServices?.pharmacy?.updatedAt || '' },
      specialistConsult: {
        status: b.supportServices?.specialistConsult?.status || 'NONE',
        specialistName: String(b.supportServices?.specialistConsult?.specialistName || ''),
        note: String(b.supportServices?.specialistConsult?.note || ''),
        updatedAt: b.supportServices?.specialistConsult?.updatedAt || '',
      },
    },
    disposition: b.disposition || 'PENDING',
    targetWard: b.targetWard || '',
    bottleneckReason: String(b.bottleneckReason || ''),
    notes: String(b.notes || ''),
    updatedAt: nowIso,
  };
  igd.patients.unshift(patient);
  const pStateForSync = ensurePonekState();
  const syncRes = syncIgdPatientToPonek(patient, pStateForSync, user.namaLengkap);
  saveState(state);
  pushAudit(user, 'INSERT', 'igd_patients', patient.id, 'IGD', `Registrasi IGD/PONEK ${patient.name} (${patient.bedNumber})`, null, patient as unknown as Record<string, unknown>);
  broadcastEvent('igd:updated', { action: 'patient_created', id: patient.id }, 'IGD');
  if (syncRes.synced) {
    broadcastEvent('ponek:updated', { action: 'synced_from_igd', id: syncRes.idPonek }, 'ALL');
    broadcastEvent('pmkp:updated', { action: 'ponek_sync', id: syncRes.idPonek }, 'ALL');
  }
  res.status(201).json({
    ...buildIgdBootstrapResponse(),
    patient,
    message: syncRes.synced
      ? `Pasien ${patient.name} didaftarkan di ${patient.bedNumber} & otomatis tersinkron ke PONEK & VK.`
      : `Pasien ${patient.name} berhasil didaftarkan di ${patient.bedNumber}.`,
  });
});

app.put('/api/igd/patients/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteIgd(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin memperbarui pasien IGD & PONEK.' });
    return;
  }
  const igd = ensureIgdState();
  const idx = igd.patients.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data pasien IGD/PONEK tidak ditemukan.' });
    return;
  }
  const old = igd.patients[idx];
  const b = req.body || {};
  const nextBed = String(b.bedNumber ?? old.bedNumber).trim().toUpperCase();
  const nextStage = b.flowStage ?? old.flowStage;
  if (
    nextStage !== 'COMPLETED' &&
    nextBed &&
    nextBed !== 'TRIASE' &&
    igd.patients.some((p) => p.id !== old.id && p.flowStage !== 'COMPLETED' && p.bedNumber.toUpperCase() === nextBed)
  ) {
    res.status(409).json({ error: `Bed ${nextBed} sedang ditempati pasien aktif lain.` });
    return;
  }
  const updated: IgdPatient = {
    ...old,
    ...b,
    id: old.id,
    bedNumber: nextBed || old.bedNumber,
    zone: b.zone && String(b.zone) in IGD_ZONE_MAP ? (String(b.zone) as IgdZoneCode) : old.zone,
    age: b.age !== undefined ? Math.max(0, Math.min(130, Number(b.age || 0))) : old.age,
    gender: b.gender === 'P' ? 'P' : b.gender === 'L' ? 'L' : old.gender,
    kodeIcd10: b.kodeIcd10 !== undefined ? String(b.kodeIcd10 || '').trim() : old.kodeIcd10,
    timestamps: { ...old.timestamps, ...(b.timestamps || {}) },
    supportServices: {
      lab: { ...old.supportServices.lab, ...(b.supportServices?.lab || {}) },
      radiology: { ...old.supportServices.radiology, ...(b.supportServices?.radiology || {}) },
      pharmacy: { ...old.supportServices.pharmacy, ...(b.supportServices?.pharmacy || {}) },
      specialistConsult: { ...old.supportServices.specialistConsult, ...(b.supportServices?.specialistConsult || {}) },
    },
    updatedAt: new Date().toISOString(),
  };
  igd.patients[idx] = updated;
  const pStateForSync = ensurePonekState();
  const syncRes = syncIgdPatientToPonek(updated, pStateForSync, user.namaLengkap, old.zone, old.bedNumber);
  saveState(state);
  pushAudit(user, 'UPDATE', 'igd_patients', updated.id, 'IGD', `Memperbarui ${updated.name} -> tahap ${updated.flowStage} (${updated.bedNumber})`, old as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
  broadcastEvent('igd:updated', { action: 'patient_updated', id: updated.id }, 'IGD');
  if (syncRes.synced) {
    broadcastEvent('ponek:updated', { action: 'synced_from_igd', id: syncRes.idPonek }, 'ALL');
    broadcastEvent('pmkp:updated', { action: 'ponek_sync', id: syncRes.idPonek }, 'ALL');
  }
  res.json({
    ...buildIgdBootstrapResponse(),
    patient: updated,
    message: syncRes.synced
      ? `Data ${updated.name} tersimpan & tersinkron ke PONEK & VK.`
      : `Data ${updated.name} tersimpan.`,
  });
});

app.delete('/api/igd/patients/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteIgdPatient(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit IGD/VK, Manajemen, atau Super Admin yang dapat menghapus data pasien.' });
    return;
  }
  const igd = ensureIgdState();
  const idx = igd.patients.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data pasien tidak ditemukan.' });
    return;
  }
  const [removed] = igd.patients.splice(idx, 1);
  const pStateForSync = ensurePonekState();
  const deletedPonek = syncDeleteFromIgdToPonek(removed, pStateForSync);
  saveState(state);
  pushAudit(user, 'DELETE', 'igd_patients', removed.id, 'IGD', `Menghapus data pasien ${removed.name} (${removed.id})`, removed as unknown as Record<string, unknown>, null);
  broadcastEvent('igd:updated', { action: 'patient_deleted', id: removed.id }, 'IGD');
  if (deletedPonek) {
    broadcastEvent('ponek:updated', { action: 'deleted_from_igd', id: removed.linkedPonekId }, 'ALL');
    broadcastEvent('pmkp:updated', { action: 'ponek_sync' }, 'ALL');
  }
  res.json({
    ...buildIgdBootstrapResponse(),
    message: deletedPonek
      ? `Data ${removed.name} dihapus & disinkronkan ke PONEK & VK.`
      : `Data ${removed.name} berhasil dihapus.`,
  });
});

app.post('/api/igd/beds', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIgdMasters(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit IGD/VK, Manajemen, atau Super Admin yang dapat mengelola Master Bed.' });
    return;
  }
  const igd = ensureIgdState();
  const b = req.body || {};
  const bedNumber = String(b.bedNumber || '').trim().toUpperCase();
  if (!bedNumber) {
    res.status(400).json({ error: 'Nomor bed wajib diisi.' });
    return;
  }
  if (igd.beds.some((item) => item.bedNumber.toUpperCase() === bedNumber)) {
    res.status(409).json({ error: `Nomor bed ${bedNumber} sudah terdaftar.` });
    return;
  }
  const zone: IgdZoneCode = String(b.zone || 'KUNING_MEDIK') in IGD_ZONE_MAP
    ? (String(b.zone) as IgdZoneCode)
    : 'KUNING_MEDIK';
  const bed: IgdBed = {
    bedNumber,
    zone,
    zoneLabel: String(b.zoneLabel || IGD_ZONE_MAP[zone].zoneLabel),
    capacityType: String(b.capacityType || 'Observasi Umum').trim(),
  };
  igd.beds.push(bed);
  saveState(state);
  pushAudit(user, 'INSERT', 'igd_beds', bed.bedNumber, 'IGD', `Menambah master bed ${bed.bedNumber} (${bed.zone})`, null, bed as unknown as Record<string, unknown>);
  broadcastEvent('igd:updated', { action: 'bed_created', id: bed.bedNumber }, 'IGD');
  res.status(201).json({ ...buildIgdBootstrapResponse(), bed, message: `Bed ${bed.bedNumber} berhasil ditambahkan.` });
});

app.put('/api/igd/beds/:bedNumber', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIgdMasters(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mengubah Master Bed.' });
    return;
  }
  const igd = ensureIgdState();
  const orig = decodeURIComponent(req.params.bedNumber).toUpperCase();
  const idx = igd.beds.findIndex((item) => item.bedNumber.toUpperCase() === orig);
  if (idx < 0) {
    res.status(404).json({ error: 'Master bed tidak ditemukan.' });
    return;
  }
  const b = req.body || {};
  const nextNumber = String(b.bedNumber || orig).trim().toUpperCase();
  if (nextNumber !== orig && igd.beds.some((item) => item.bedNumber.toUpperCase() === nextNumber)) {
    res.status(409).json({ error: `Nomor bed ${nextNumber} sudah digunakan.` });
    return;
  }
  const zone: IgdZoneCode = b.zone && String(b.zone) in IGD_ZONE_MAP
    ? (String(b.zone) as IgdZoneCode)
    : igd.beds[idx].zone;
  const updated: IgdBed = {
    bedNumber: nextNumber,
    zone,
    zoneLabel: String(b.zoneLabel || IGD_ZONE_MAP[zone].zoneLabel),
    capacityType: String(b.capacityType ?? igd.beds[idx].capacityType).trim(),
  };
  igd.beds[idx] = updated;
  igd.patients.forEach((p) => {
    if (p.flowStage !== 'COMPLETED' && p.bedNumber.toUpperCase() === orig) {
      p.bedNumber = nextNumber;
      p.zone = zone;
    }
  });
  saveState(state);
  pushAudit(user, 'UPDATE', 'igd_beds', nextNumber, 'IGD', `Memperbarui master bed ${orig} -> ${nextNumber}`, null, updated as unknown as Record<string, unknown>);
  broadcastEvent('igd:updated', { action: 'bed_updated', id: nextNumber }, 'IGD');
  res.json({ ...buildIgdBootstrapResponse(), bed: updated, message: `Bed ${nextNumber} berhasil diperbarui.` });
});

app.delete('/api/igd/beds/:bedNumber', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIgdMasters(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin menghapus Master Bed.' });
    return;
  }
  const igd = ensureIgdState();
  const target = decodeURIComponent(req.params.bedNumber).toUpperCase();
  if (igd.patients.some((p) => p.flowStage !== 'COMPLETED' && p.bedNumber.toUpperCase() === target)) {
    res.status(409).json({ error: `Bed ${target} masih digunakan pasien aktif. Pindahkan pasien terlebih dahulu.` });
    return;
  }
  const idx = igd.beds.findIndex((item) => item.bedNumber.toUpperCase() === target);
  if (idx < 0) {
    res.status(404).json({ error: 'Master bed tidak ditemukan.' });
    return;
  }
  const [removed] = igd.beds.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'igd_beds', removed.bedNumber, 'IGD', `Menghapus master bed ${removed.bedNumber}`, removed as unknown as Record<string, unknown>, null);
  broadcastEvent('igd:updated', { action: 'bed_deleted', id: removed.bedNumber }, 'IGD');
  res.json({ ...buildIgdBootstrapResponse(), message: `Bed ${removed.bedNumber} berhasil dihapus.` });
});

app.post('/api/igd/staff', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIgdMasters(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit IGD/VK, Manajemen, atau Super Admin yang dapat mengelola staf IGD & PONEK.' });
    return;
  }
  const igd = ensureIgdState();
  const b = req.body || {};
  const fullName = String(b.fullName || '').trim();
  if (!fullName) {
    res.status(400).json({ error: 'Nama tenaga medis wajib diisi.' });
    return;
  }
  const category = ['DOKTER_IGD', 'PERAWAT_IGD', 'BIDAN_PONEK'].includes(String(b.category))
    ? (String(b.category) as IgdStaff['category'])
    : 'PERAWAT_IGD';
  const nextNum = igd.staff.reduce((max, s) => {
    const m = String(s.staffId).match(/(\d+)$/);
    return Math.max(max, m ? Number(m[1]) : 10);
  }, 10) + 1;
  const staff: IgdStaff = {
    staffId: `MED-${String(nextNum).padStart(3, '0')}`,
    nipSip: String(b.nipSip || '').trim(),
    fullName,
    category,
    specialtyOrUnit: String(b.specialtyOrUnit || '').trim(),
    phone: String(b.phone || '').trim(),
    schedule: String(b.schedule || '').trim(),
    status: b.status === 'CUTI_NONAKTIF' ? 'CUTI_NONAKTIF' : 'AKTIF',
    updatedAt: new Date().toISOString(),
  };
  igd.staff.push(staff);
  saveState(state);
  pushAudit(user, 'INSERT', 'igd_staff', staff.staffId, 'IGD', `Menambah tenaga medis ${staff.fullName} (${staff.category})`, null, staff as unknown as Record<string, unknown>);
  broadcastEvent('igd:updated', { action: 'staff_created', id: staff.staffId }, 'IGD');
  res.status(201).json({ ...buildIgdBootstrapResponse(), staff, message: `${staff.fullName} berhasil ditambahkan.` });
});

app.put('/api/igd/staff/:staffId', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIgdMasters(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mengubah data staf IGD & PONEK.' });
    return;
  }
  const igd = ensureIgdState();
  const id = decodeURIComponent(req.params.staffId);
  const idx = igd.staff.findIndex((s) => s.staffId === id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data tenaga medis tidak ditemukan.' });
    return;
  }
  const b = req.body || {};
  const old = igd.staff[idx];
  const updated: IgdStaff = {
    ...old,
    nipSip: b.nipSip !== undefined ? String(b.nipSip).trim() : old.nipSip,
    fullName: b.fullName !== undefined ? String(b.fullName).trim() : old.fullName,
    category: ['DOKTER_IGD', 'PERAWAT_IGD', 'BIDAN_PONEK'].includes(String(b.category))
      ? (String(b.category) as IgdStaff['category'])
      : old.category,
    specialtyOrUnit: b.specialtyOrUnit !== undefined ? String(b.specialtyOrUnit).trim() : old.specialtyOrUnit,
    phone: b.phone !== undefined ? String(b.phone).trim() : old.phone,
    schedule: b.schedule !== undefined ? String(b.schedule).trim() : old.schedule,
    status: b.status === 'CUTI_NONAKTIF' ? 'CUTI_NONAKTIF' : b.status === 'AKTIF' ? 'AKTIF' : old.status,
    updatedAt: new Date().toISOString(),
  };
  igd.staff[idx] = updated;
  saveState(state);
  pushAudit(user, 'UPDATE', 'igd_staff', updated.staffId, 'IGD', `Memperbarui tenaga medis ${updated.fullName}`, old as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
  broadcastEvent('igd:updated', { action: 'staff_updated', id: updated.staffId }, 'IGD');
  res.json({ ...buildIgdBootstrapResponse(), staff: updated, message: `Data ${updated.fullName} berhasil diperbarui.` });
});

app.delete('/api/igd/staff/:staffId', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIgdMasters(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin menghapus data staf IGD & PONEK.' });
    return;
  }
  const igd = ensureIgdState();
  const id = decodeURIComponent(req.params.staffId);
  const idx = igd.staff.findIndex((s) => s.staffId === id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data tenaga medis tidak ditemukan.' });
    return;
  }
  const [removed] = igd.staff.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'igd_staff', removed.staffId, 'IGD', `Menghapus tenaga medis ${removed.fullName}`, removed as unknown as Record<string, unknown>, null);
  broadcastEvent('igd:updated', { action: 'staff_deleted', id: removed.staffId }, 'IGD');
  res.json({ ...buildIgdBootstrapResponse(), message: `${removed.fullName} berhasil dihapus.` });
});

app.post('/api/igd/reset', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIgdMasters(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit IGD/VK, Manajemen, atau Super Admin yang dapat mereset data simulasi IGD.' });
    return;
  }
  state.igd = createInitialIgdSeed();
  ensureStandardPonekBedsInIgd(state.igd.beds);
  if (state.ponek) {
    reconcilePonekAndIgdStates(state.igd, state.ponek);
  }
  saveState(state);
  pushAudit(user, 'UPDATE', 'igd_patients', 'RESET', 'IGD', 'Mereset data operasional demo IGD & PONEK ke kondisi awal (19 bed termasuk PNK-01)', null, null);
  broadcastEvent('igd:updated', { action: 'reset' }, 'IGD');
  broadcastEvent('ponek:updated', { action: 'reconciled_after_igd_reset' }, 'ALL');
  res.json({ ...buildIgdBootstrapResponse(), message: 'Data simulasi IGD berhasil direset & disinkronkan ulang dengan PONEK & VK (19 bed termasuk PNK-01).' });
});

// ===================== MODUL REKAM MEDIS (RM) — KODING & KLAIM =====================
function ensureRmState(): RmStateBundle {
  if (
    !state.rm ||
    !Array.isArray(state.rm.inap) ||
    !Array.isArray(state.rm.jalan) ||
    !Array.isArray(state.rm.pending) ||
    !Array.isArray(state.rm.locks)
  ) {
    state.rm = createInitialRmSeed();
    saveState(state);
  }
  return state.rm;
}

function buildRmBootstrapResponse() {
  const rm = ensureRmState();
  return {
    inap: rm.inap,
    jalan: rm.jalan,
    pending: rm.pending,
    locks: rm.locks,
    serverTime: new Date().toISOString(),
  };
}

function makeRmInapRecord(b: Record<string, unknown>, actorName: string, existing?: RmClaimInap): RmClaimInap {
  const rawSep = String(b.noSep ?? existing?.noSep ?? '-').trim() || '-';
  const noSep = rawSep === '-' || /^(KONSUL|RB)_/i.test(rawSep) ? rawSep : extractCanonicalBpjsSep(rawSep) || rawSep;
  const namaPasien = String(b.namaPasien ?? existing?.namaPasien ?? '').trim();
  const tglReg = normalizeRmDate(b.tanggalRegistrasi ?? existing?.tanggalRegistrasi ?? '', noSep);
  const tglPulang = normalizeRmDate(b.tanggalPulang ?? existing?.tanggalPulang ?? '', noSep);
  const tglAcuan =
    normalizeRmDate(b.tanggalAcuanKlaim ?? existing?.tanggalAcuanKlaim ?? '', noSep) || tglPulang || tglReg;
  const periodYm = extractPeriodYmFromRecord(tglAcuan, tglPulang, tglReg, noSep);
  const icd10 = normalizeIcdList(b.icd10 ?? existing?.icd10 ?? '');
  const icd9 = normalizeIcdList(b.icd9 ?? existing?.icd9 ?? '');
  const tarifRaw = parseTarifNumber(b.tarifInacbg ?? existing?.tarifInacbg ?? 0);
  const statusPending: 'Ya' | 'Tidak' =
    (b.statusPending ?? existing?.statusPending) === 'Ya' ? 'Ya' : 'Tidak';
  const roomNorm = normalizeInpatientRoom(b.namaRuangan ?? existing?.namaRuangan ?? '');
  const tindakLanjut = String(b.tindakLanjut ?? existing?.tindakLanjut ?? '').trim();
  const ev = computeCodingAndCompleteness({
    jenisRawat: 'Rawat Inap',
    noSep,
    namaPasien,
    tanggalAcuanKlaim: tglAcuan,
    icd10,
    icd9,
    tarifInacbg: tarifRaw,
    statusPending,
    forceKonsul: typeof b.isKonsulInternal === 'boolean' ? b.isKonsulInternal : existing?.isKonsulInternal,
    forceBayiSehat: typeof b.isBayiSehat === 'boolean' ? b.isBayiSehat : undefined,
  });
  const rsNorm = normalizeRsRujukan(b.rsRujukan ?? existing?.rsRujukan ?? '', tindakLanjut);
  const rujukEksternal: 'Ya' | 'Tidak' =
    b.rujukEksternal === 'Ya' || b.rujukEksternal === 'Tidak'
      ? (b.rujukEksternal as 'Ya' | 'Tidak')
      : rsNorm.rujukEksternal;
  const tglLahir = normalizeRmDate(b.tanggalLahir ?? existing?.tanggalLahir ?? '');
  const usiaRaw = String(b.usiaPasien ?? existing?.usiaPasien ?? '').trim();
  const usiaPasien = usiaRaw || computeUsiaPasien(tglLahir, tglReg || tglAcuan);

  return {
    id: existing?.id || `RM-RI-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
    noSep,
    parentSep: String(b.parentSep ?? existing?.parentSep ?? '').trim(),
    namaPasien,
    noRm: String(b.noRm ?? existing?.noRm ?? '').trim(),
    hakKelas: String(b.hakKelas ?? existing?.hakKelas ?? '').trim(),
    namaRuangan: roomNorm.namaRuangan || String(b.namaRuangan ?? existing?.namaRuangan ?? '').trim(),
    nomorKamar: String(b.nomorKamar ?? existing?.nomorKamar ?? roomNorm.nomorKamar).trim(),
    kelasRawat: String(b.kelasRawat ?? existing?.kelasRawat ?? roomNorm.kelasRawat).trim(),
    tanggalRegistrasi: tglReg,
    tanggalPulang: tglPulang,
    tanggalAcuanKlaim: tglAcuan,
    periodYm,
    namaDpjp: normalizeDpjpName(b.namaDpjp ?? existing?.namaDpjp ?? '', state.master.dokterList),
    icd10,
    icd9,
    tarifInacbg: ev.isBayiSehat || ev.isKonsulInternal ? 0 : tarifRaw,
    statusPending,
    alasanPending: statusPending === 'Ya' ? String(b.alasanPending ?? existing?.alasanPending ?? '').trim() : '',
    rujukEksternal,
    rsRujukan: rujukEksternal === 'Ya' ? rsNorm.rsRujukan || String(b.rsRujukan ?? existing?.rsRujukan ?? '').trim() : '',
    tindakLanjut,
    statusKoding: ev.statusKoding,
    statusAkhir: ev.statusAkhir,
    isBayiSehat: ev.isBayiSehat,
    isKonsulInternal: ev.isKonsulInternal,
    jenisKelamin:
      b.jenisKelamin === 'Perempuan' || b.jenisKelamin === 'Laki-laki'
        ? b.jenisKelamin
        : existing?.jenisKelamin || '',
    tanggalLahir: tglLahir,
    usiaPasien,
    catatan: String(b.catatan ?? existing?.catatan ?? '').trim(),
    sourceImport: String(b.sourceImport ?? existing?.sourceImport ?? 'Input Manual'),
    updatedBy: actorName,
    updatedAt: new Date().toISOString(),
  };
}

function makeRmJalanRecord(b: Record<string, unknown>, actorName: string, existing?: RmClaimJalan): RmClaimJalan {
  const rawSep = String(b.noSep ?? existing?.noSep ?? '-').trim() || '-';
  const noSep = rawSep === '-' || /^(KONSUL|RB)_/i.test(rawSep) ? rawSep : extractCanonicalBpjsSep(rawSep) || rawSep;
  const namaPasien = String(b.namaPasien ?? existing?.namaPasien ?? '').trim();
  const jenisLayanan = normalizeOutpatientPoli(b.jenisLayanan ?? existing?.jenisLayanan ?? 'Poli Umum');
  const tglReg = normalizeRmDate(b.tanggalRegistrasi ?? existing?.tanggalRegistrasi ?? '', noSep);
  const tglAcuan =
    normalizeRmDate(b.tanggalAcuanKlaim ?? existing?.tanggalAcuanKlaim ?? '', noSep) || tglReg;
  const periodYm = extractPeriodYmFromRecord(tglAcuan, '', tglReg, noSep);
  const icd10 = normalizeIcdList(b.icd10 ?? existing?.icd10 ?? '');
  const icd9 = normalizeIcdList(b.icd9 ?? existing?.icd9 ?? '');
  const tarifRaw = parseTarifNumber(b.tarifInacbg ?? existing?.tarifInacbg ?? 0);
  const statusPending: 'Ya' | 'Tidak' =
    (b.statusPending ?? existing?.statusPending) === 'Ya' ? 'Ya' : 'Tidak';
  const tindakLanjut = String(b.tindakLanjut ?? existing?.tindakLanjut ?? '').trim();
  const ev = computeCodingAndCompleteness({
    jenisRawat: 'Rawat Jalan',
    noSep,
    namaPasien,
    jenisLayanan,
    tanggalAcuanKlaim: tglAcuan,
    icd10,
    icd9,
    tarifInacbg: tarifRaw,
    statusPending,
    forceKonsul: typeof b.isKonsulInternal === 'boolean' ? b.isKonsulInternal : existing?.isKonsulInternal,
  });
  const rsNorm = normalizeRsRujukan(b.rsRujukan ?? existing?.rsRujukan ?? '', tindakLanjut);
  const rujukEksternal: 'Ya' | 'Tidak' =
    b.rujukEksternal === 'Ya' || b.rujukEksternal === 'Tidak'
      ? (b.rujukEksternal as 'Ya' | 'Tidak')
      : rsNorm.rujukEksternal;
  const tglLahir = normalizeRmDate(b.tanggalLahir ?? existing?.tanggalLahir ?? '');
  const usiaRaw = String(b.usiaPasien ?? existing?.usiaPasien ?? '').trim();
  const usiaPasien = usiaRaw || computeUsiaPasien(tglLahir, tglReg || tglAcuan);

  return {
    id: existing?.id || `RM-RJ-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
    noSep,
    parentSep: String(b.parentSep ?? existing?.parentSep ?? '').trim(),
    namaPasien,
    noRm: String(b.noRm ?? existing?.noRm ?? '').trim(),
    jenisLayanan,
    tanggalRegistrasi: tglReg,
    tanggalAcuanKlaim: tglAcuan,
    periodYm,
    dpjp: normalizeDpjpName(b.dpjp ?? existing?.dpjp ?? '', state.master.dokterList),
    icd10,
    icd9,
    tarifInacbg: ev.isKonsulInternal ? 0 : tarifRaw,
    statusPending,
    alasanPending: statusPending === 'Ya' ? String(b.alasanPending ?? existing?.alasanPending ?? '').trim() : '',
    rujukEksternal,
    rsRujukan: rujukEksternal === 'Ya' ? rsNorm.rsRujukan || String(b.rsRujukan ?? existing?.rsRujukan ?? '').trim() : '',
    tindakLanjut,
    statusKoding: ev.statusKoding,
    ketTidakLengkap: ev.ketTidakLengkap,
    statusAkhir: ev.statusAkhir,
    isKonsulInternal: ev.isKonsulInternal,
    masukRanapExcluded: existing?.masukRanapExcluded || false,
    jenisKelamin:
      b.jenisKelamin === 'Perempuan' || b.jenisKelamin === 'Laki-laki'
        ? b.jenisKelamin
        : existing?.jenisKelamin || '',
    tanggalLahir: tglLahir,
    usiaPasien,
    catatan: String(b.catatan ?? existing?.catatan ?? '').trim(),
    sourceImport: String(b.sourceImport ?? existing?.sourceImport ?? 'Input Manual'),
    updatedBy: actorName,
    updatedAt: new Date().toISOString(),
  };
}

app.get('/api/rm/bootstrap', requireAuth, (req: AuthedRequest, res) => {
  if (!canAccessRmModule(req.user!)) {
    res.status(403).json({ error: 'Akses terbatas untuk unit Rekam Medis (RM), Manajemen, dan Super Admin.' });
    return;
  }
  res.json(buildRmBootstrapResponse());
});

// ---- RM Rawat Inap CRUD ----
app.post('/api/rm/inap', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRm(user)) {
    res.status(403).json({ error: 'Hanya petugas Rekam Medis (RM), Manajemen, atau Super Admin yang dapat menambah klaim.' });
    return;
  }
  const rm = ensureRmState();
  const b = (req.body || {}) as Record<string, unknown>;
  if (!String(b.namaPasien || '').trim()) {
    res.status(400).json({ error: 'Nama pasien wajib diisi.' });
    return;
  }
  const rec = makeRmInapRecord(b, user.namaLengkap);
  const lock = findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', rec.periodYm);
  if (lock) {
    res.status(423).json({ error: `Periode ${formatPeriodYmLabel(rec.periodYm)} sedang dikunci (${lock.reason || 'Closing bulanan'}).` });
    return;
  }
  rm.inap.unshift(rec);
  rm.jalan = markIgdToRanapDuplicates(rm.jalan, rm.inap).updatedJalan;
  saveState(state);
  pushAudit(user, 'INSERT', 'rm_claims_inap', rec.id, 'RM', `Input klaim Ranap ${rec.namaPasien} (${rec.statusKoding === 'Sudah' ? 'Sudah Dicoding' : 'Antrean Belum Dicoding'})`, null, rec as unknown as Record<string, unknown>);
  broadcastEvent('rm:updated', { action: 'inap_created', id: rec.id }, 'RM');
  res.status(201).json({ ...buildRmBootstrapResponse(), record: rec, message: `Data ${rec.namaPasien} tersimpan (${rec.statusKoding === 'Sudah' ? 'Sudah Dicoding' : 'Belum Dicoding'}).` });
});

app.put('/api/rm/inap/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRm(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mengubah klaim Rawat Inap.' });
    return;
  }
  const rm = ensureRmState();
  const idx = rm.inap.findIndex((r) => r.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data klaim Rawat Inap tidak ditemukan.' });
    return;
  }
  const old = rm.inap[idx];
  const oldLock = findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', old.periodYm);
  if (oldLock) {
    res.status(423).json({ error: `Periode ${formatPeriodYmLabel(old.periodYm)} sedang dikunci (${oldLock.reason || 'Closing bulanan'}).` });
    return;
  }
  const updated = makeRmInapRecord((req.body || {}) as Record<string, unknown>, user.namaLengkap, old);
  const newLock = findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', updated.periodYm);
  if (newLock) {
    res.status(423).json({ error: `Periode tujuan ${formatPeriodYmLabel(updated.periodYm)} sedang dikunci.` });
    return;
  }
  rm.inap[idx] = updated;
  rm.jalan = markIgdToRanapDuplicates(rm.jalan, rm.inap).updatedJalan;
  saveState(state);
  pushAudit(user, 'UPDATE', 'rm_claims_inap', updated.id, 'RM', `Koding/update Ranap ${updated.namaPasien}: ICD-10 [${updated.icd10 || '-'}] · ${updated.statusKoding}`, old as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
  broadcastEvent('rm:updated', { action: 'inap_updated', id: updated.id }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), record: updated, message: `Koding ${updated.namaPasien} tersimpan (${updated.statusKoding === 'Sudah' ? 'Sudah Dicoding' : 'Belum Dicoding'}).` });
});

app.delete('/api/rm/inap/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRm(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit RM, Manajemen, atau Super Admin yang dapat menghapus data klaim.' });
    return;
  }
  const rm = ensureRmState();
  const idx = rm.inap.findIndex((r) => r.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data klaim Rawat Inap tidak ditemukan.' });
    return;
  }
  const target = rm.inap[idx];
  const lock = findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', target.periodYm);
  if (lock) {
    res.status(423).json({ error: `Tidak dapat menghapus: periode ${formatPeriodYmLabel(target.periodYm)} sedang dikunci.` });
    return;
  }
  rm.inap.splice(idx, 1);
  rm.jalan = markIgdToRanapDuplicates(rm.jalan, rm.inap).updatedJalan;
  saveState(state);
  pushAudit(user, 'DELETE', 'rm_claims_inap', target.id, 'RM', `Menghapus klaim Ranap ${target.namaPasien} (${target.noSep})`, target as unknown as Record<string, unknown>, null);
  broadcastEvent('rm:updated', { action: 'inap_deleted', id: target.id }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), message: `Data ${target.namaPasien} berhasil dihapus.` });
});

// ---- RM Rawat Jalan / IGD CRUD ----
app.post('/api/rm/jalan', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRm(user)) {
    res.status(403).json({ error: 'Hanya petugas Rekam Medis (RM), Manajemen, atau Super Admin yang dapat menambah klaim.' });
    return;
  }
  const rm = ensureRmState();
  const b = (req.body || {}) as Record<string, unknown>;
  if (!String(b.namaPasien || '').trim()) {
    res.status(400).json({ error: 'Nama pasien wajib diisi.' });
    return;
  }
  const rec = makeRmJalanRecord(b, user.namaLengkap);
  const lock = findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', rec.periodYm);
  if (lock) {
    res.status(423).json({ error: `Periode ${formatPeriodYmLabel(rec.periodYm)} sedang dikunci (${lock.reason || 'Closing bulanan'}).` });
    return;
  }
  rm.jalan.unshift(rec);
  rm.jalan = markIgdToRanapDuplicates(rm.jalan, rm.inap).updatedJalan;
  saveState(state);
  pushAudit(user, 'INSERT', 'rm_claims_jalan', rec.id, 'RM', `Input klaim Rajal/IGD ${rec.namaPasien} (${rec.jenisLayanan})`, null, rec as unknown as Record<string, unknown>);
  broadcastEvent('rm:updated', { action: 'jalan_created', id: rec.id }, 'RM');
  res.status(201).json({ ...buildRmBootstrapResponse(), record: rec, message: `Data ${rec.namaPasien} tersimpan (${rec.statusKoding === 'Sudah' ? 'Sudah Dicoding' : 'Belum Dicoding'}).` });
});

app.put('/api/rm/jalan/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRm(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mengubah klaim Rawat Jalan/IGD.' });
    return;
  }
  const rm = ensureRmState();
  const idx = rm.jalan.findIndex((r) => r.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data klaim Rawat Jalan/IGD tidak ditemukan.' });
    return;
  }
  const old = rm.jalan[idx];
  const oldLock = findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', old.periodYm);
  if (oldLock) {
    res.status(423).json({ error: `Periode ${formatPeriodYmLabel(old.periodYm)} sedang dikunci.` });
    return;
  }
  const updated = makeRmJalanRecord((req.body || {}) as Record<string, unknown>, user.namaLengkap, old);
  const newLock = findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', updated.periodYm);
  if (newLock) {
    res.status(423).json({ error: `Periode tujuan ${formatPeriodYmLabel(updated.periodYm)} sedang dikunci.` });
    return;
  }
  rm.jalan[idx] = updated;
  rm.jalan = markIgdToRanapDuplicates(rm.jalan, rm.inap).updatedJalan;
  saveState(state);
  pushAudit(user, 'UPDATE', 'rm_claims_jalan', updated.id, 'RM', `Koding/update Rajal/IGD ${updated.namaPasien}: ICD-10 [${updated.icd10 || '-'}] · ${updated.statusKoding}`, old as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
  broadcastEvent('rm:updated', { action: 'jalan_updated', id: updated.id }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), record: updated, message: `Koding ${updated.namaPasien} tersimpan (${updated.statusKoding === 'Sudah' ? 'Sudah Dicoding' : 'Belum Dicoding'}).` });
});

app.delete('/api/rm/jalan/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRm(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit RM, Manajemen, atau Super Admin yang dapat menghapus data klaim.' });
    return;
  }
  const rm = ensureRmState();
  const idx = rm.jalan.findIndex((r) => r.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data klaim Rawat Jalan/IGD tidak ditemukan.' });
    return;
  }
  const target = rm.jalan[idx];
  const lock = findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', target.periodYm);
  if (lock) {
    res.status(423).json({ error: `Tidak dapat menghapus: periode ${formatPeriodYmLabel(target.periodYm)} sedang dikunci.` });
    return;
  }
  rm.jalan.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'rm_claims_jalan', target.id, 'RM', `Menghapus klaim Rajal/IGD ${target.namaPasien} (${target.noSep})`, target as unknown as Record<string, unknown>, null);
  broadcastEvent('rm:updated', { action: 'jalan_deleted', id: target.id }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), message: `Data ${target.namaPasien} berhasil dihapus.` });
});

// ---- RM Pending Tahap 1 & 2 ----
app.post('/api/rm/pending', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRm(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin menambah data Pending.' });
    return;
  }
  const rm = ensureRmState();
  const b = (req.body || {}) as Record<string, unknown>;
  const tahap = b.tahap === 'Tahap_2' ? 'Tahap_2' : 'Tahap_1';
  const scope = tahap === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
  const noSep = String(b.noSep || '-').trim() || '-';
  const tglReg = normalizeRmDate(b.tanggalRegistrasi || '', noSep);
  const tglPulang = normalizeRmDate(b.tanggalPulang || '', noSep);
  const tglAcuan = normalizeRmDate(b.tanggalAcuanKlaim || '', noSep) || tglPulang || tglReg;
  const periodYm = extractPeriodYmFromRecord(tglAcuan, tglPulang, tglReg, noSep);
  const lock = findActiveLockForPeriod(rm.locks, scope, periodYm);
  if (lock) {
    res.status(423).json({ error: `Periode ${formatPeriodYmLabel(periodYm)} pada ${tahap === 'Tahap_2' ? 'Pending Tahap 2' : 'Pending Tahap 1'} sedang dikunci.` });
    return;
  }
  const icd10 = normalizeIcdList(b.icd10 || '');
  const icd9 = normalizeIcdList(b.icd9 || '');
  const tarif = parseTarifNumber(b.tarifInacbg || 0);
  const selesaiRevisi = Boolean(b.selesaiRevisi);
  const rec: RmClaimPending = {
    id: `RM-${tahap === 'Tahap_2' ? 'PD2' : 'PD1'}-${Date.now().toString(36).toUpperCase()}`,
    tahap,
    jenisLayanan: b.jenisLayanan === 'Rawat Inap' ? 'Rawat Inap' : 'Rawat Jalan',
    noSep: noSep === '-' ? '-' : extractCanonicalBpjsSep(noSep) || noSep,
    namaPasien: String(b.namaPasien || '').trim() || `Pasien ${noSep}`,
    noRm: String(b.noRm || '').trim(),
    namaRuangan: String(b.namaRuangan || '').trim(),
    tanggalRegistrasi: tglReg,
    tanggalPulang: tglPulang,
    tanggalAcuanKlaim: tglAcuan,
    periodYm,
    namaDpjp: normalizeDpjpName(b.namaDpjp || '', state.master.dokterList),
    icd10Asal: normalizeIcdList(b.icd10Asal || icd10),
    icd9Asal: normalizeIcdList(b.icd9Asal || icd9),
    tarifAsal: parseTarifNumber(b.tarifAsal || tarif),
    icd10,
    icd9,
    tarifInacbg: tarif,
    alasanPending: String(b.alasanPending || '').trim(),
    statusRevisi: selesaiRevisi ? '[SELESAI REVISI]' : tahap === 'Tahap_2' ? '[PENDING TAHAP 2]' : '',
    statusKoding: icd10 ? 'Sudah' : 'Belum',
    selesaiRevisi,
    catatan: String(b.catatan || '').trim(),
    updatedBy: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  };
  rm.pending.unshift(rec);
  saveState(state);
  pushAudit(user, 'INSERT', 'rm_claims_pending', rec.id, 'RM', `Menambah ${tahap} untuk ${rec.namaPasien} (${rec.noSep})`, null, rec as unknown as Record<string, unknown>);
  broadcastEvent('rm:updated', { action: 'pending_created', id: rec.id }, 'RM');
  res.status(201).json({ ...buildRmBootstrapResponse(), record: rec, message: `Data Pending ${tahap === 'Tahap_2' ? 'Tahap 2' : 'Tahap 1'} tersimpan.` });
});

app.put('/api/rm/pending/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRm(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin memperbarui data Pending.' });
    return;
  }
  const rm = ensureRmState();
  const idx = rm.pending.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data Pending tidak ditemukan.' });
    return;
  }
  const old = rm.pending[idx];
  const scope = old.tahap === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
  const lock = findActiveLockForPeriod(rm.locks, scope, old.periodYm);
  if (lock) {
    res.status(423).json({ error: `Periode ${formatPeriodYmLabel(old.periodYm)} sedang dikunci.` });
    return;
  }
  const b = (req.body || {}) as Record<string, unknown>;
  const icd10 = normalizeIcdList(b.icd10 ?? old.icd10);
  const icd9 = normalizeIcdList(b.icd9 ?? old.icd9);
  const tarif = parseTarifNumber(b.tarifInacbg ?? old.tarifInacbg);
  const selesaiRevisi = b.selesaiRevisi !== undefined ? Boolean(b.selesaiRevisi) : old.selesaiRevisi;
  let statusRevisi = String(b.statusRevisi ?? old.statusRevisi).trim();
  if (selesaiRevisi && !/\[SELESAI REVISI\]/i.test(statusRevisi)) {
    statusRevisi = `${statusRevisi} [SELESAI REVISI]`.trim();
  }
  if (!selesaiRevisi) {
    statusRevisi = statusRevisi.replace(/\[SELESAI REVISI\]/gi, '').trim();
  }
  const updated: RmClaimPending = {
    ...old,
    namaDpjp: b.namaDpjp !== undefined ? normalizeDpjpName(b.namaDpjp, state.master.dokterList) : old.namaDpjp,
    icd10,
    icd9,
    tarifInacbg: tarif,
    alasanPending: b.alasanPending !== undefined ? String(b.alasanPending).trim() : old.alasanPending,
    catatan: b.catatan !== undefined ? String(b.catatan).trim() : old.catatan,
    statusKoding: icd10 ? 'Sudah' : 'Belum',
    selesaiRevisi,
    statusRevisi,
    updatedBy: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  };
  rm.pending[idx] = updated;
  saveState(state);
  pushAudit(user, 'UPDATE', 'rm_claims_pending', updated.id, 'RM', `Revisi koding ${updated.tahap} ${updated.namaPasien}: ICD-10 [${updated.icd10 || '-'}]`, old as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
  broadcastEvent('rm:updated', { action: 'pending_updated', id: updated.id }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), record: updated, message: `Revisi ${updated.namaPasien} berhasil disimpan.` });
});

app.post('/api/rm/pending/:id/escalate', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRm(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mengeskalasi ke Pending Tahap 2.' });
    return;
  }
  const rm = ensureRmState();
  const src = rm.pending.find((p) => p.id === req.params.id);
  if (!src) {
    res.status(404).json({ error: 'Data Pending Tahap 1 tidak ditemukan.' });
    return;
  }
  const lock2 = findActiveLockForPeriod(rm.locks, 'PENDING_2', src.periodYm);
  if (lock2) {
    res.status(423).json({ error: `Periode ${formatPeriodYmLabel(src.periodYm)} pada Pending Tahap 2 sedang dikunci.` });
    return;
  }
  if (rm.pending.some((p) => p.tahap === 'Tahap_2' && p.noSep === src.noSep && src.noSep !== '-')) {
    res.status(409).json({ error: `SEP ${src.noSep} sudah terdaftar di Pending Tahap 2.` });
    return;
  }
  const escalated: RmClaimPending = {
    ...src,
    id: `RM-PD2-${Date.now().toString(36).toUpperCase()}`,
    tahap: 'Tahap_2',
    icd10Asal: src.icd10 || src.icd10Asal,
    icd9Asal: src.icd9 || src.icd9Asal,
    tarifAsal: src.tarifInacbg || src.tarifAsal,
    alasanPending: String(req.body?.alasanPending || src.alasanPending || 'Eskalasi Pending Tahap 2').trim(),
    statusRevisi: '[PENDING TAHAP 2]',
    selesaiRevisi: false,
    updatedBy: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  };
  rm.pending.unshift(escalated);
  saveState(state);
  pushAudit(user, 'INSERT', 'rm_claims_pending', escalated.id, 'RM', `Eskalasi Pending Tahap 1 -> Tahap 2: ${escalated.namaPasien}`, null, escalated as unknown as Record<string, unknown>);
  broadcastEvent('rm:updated', { action: 'pending_escalated', id: escalated.id }, 'RM');
  res.status(201).json({ ...buildRmBootstrapResponse(), record: escalated, message: `${src.namaPasien} berhasil dieskalasi ke Pending Tahap 2 (riwayat Tahap 1 tetap utuh).` });
});

app.delete('/api/rm/pending/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRm(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit RM, Manajemen, atau Super Admin yang dapat menghapus data Pending.' });
    return;
  }
  const rm = ensureRmState();
  const idx = rm.pending.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Data Pending tidak ditemukan.' });
    return;
  }
  const target = rm.pending[idx];
  const scope = target.tahap === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
  const lock = findActiveLockForPeriod(rm.locks, scope, target.periodYm);
  if (lock) {
    res.status(423).json({ error: `Tidak dapat menghapus: periode ${formatPeriodYmLabel(target.periodYm)} sedang dikunci.` });
    return;
  }
  rm.pending.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'rm_claims_pending', target.id, 'RM', `Menghapus ${target.tahap} ${target.namaPasien}`, target as unknown as Record<string, unknown>, null);
  broadcastEvent('rm:updated', { action: 'pending_deleted', id: target.id }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), message: `Data Pending ${target.namaPasien} berhasil dihapus.` });
});

// ---- RM Bulk Delete ----
app.post('/api/rm/bulk-delete', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRm(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit RM, Manajemen, atau Super Admin yang dapat menghapus massal.' });
    return;
  }
  const rm = ensureRmState();
  const target = String(req.body?.target || 'inap');
  const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : [];
  const idSet = new Set(ids);
  let deletedCount = 0;
  let skippedLocked = 0;

  if (target === 'inap') {
    rm.inap = rm.inap.filter((r) => {
      if (!idSet.has(r.id)) return true;
      if (findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', r.periodYm)) {
        skippedLocked++;
        return true;
      }
      deletedCount++;
      return false;
    });
    rm.jalan = markIgdToRanapDuplicates(rm.jalan, rm.inap).updatedJalan;
  } else if (target === 'jalan') {
    rm.jalan = rm.jalan.filter((r) => {
      if (!idSet.has(r.id)) return true;
      if (findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', r.periodYm)) {
        skippedLocked++;
        return true;
      }
      deletedCount++;
      return false;
    });
  } else if (target === 'pending') {
    rm.pending = rm.pending.filter((r) => {
      if (!idSet.has(r.id)) return true;
      const scope = r.tahap === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
      if (findActiveLockForPeriod(rm.locks, scope, r.periodYm)) {
        skippedLocked++;
        return true;
      }
      deletedCount++;
      return false;
    });
  }

  saveState(state);
  pushAudit(user, 'DELETE', `rm_${target}`, 'BULK', 'RM', `Hapus massal ${deletedCount} baris (${skippedLocked} dilewati terkunci)`, null, { deletedCount, skippedLocked });
  broadcastEvent('rm:updated', { action: 'bulk_delete', target }, 'RM');
  res.json({
    ...buildRmBootstrapResponse(),
    deletedCount,
    skippedLocked,
    message: `${deletedCount} baris dihapus${skippedLocked > 0 ? `, ${skippedLocked} dilewati karena periode dikunci` : ''}.`,
  });
});

// ---- RM Smart Import (Excel Rekap, Semongko, TXT E-Klaim, Pending T1/T2) ----
app.post('/api/rm/import', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteRm(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mengimpor data ke modul RM.' });
    return;
  }
  const rm = ensureRmState();
  const kind = String(req.body?.kind || 'REKAP_INAP') as RmImportKind;
  const rows = Array.isArray(req.body?.rows) ? (req.body.rows as Record<string, unknown>[]) : [];

  const summary: RmImportSummary = {
    kind,
    insertedCount: 0,
    updatedCount: 0,
    queuedUncodedCount: 0,
    alreadyCodedCount: 0,
    skippedLockedCount: 0,
    skippedDuplicateCount: 0,
    excludedIgdToRanapCount: 0,
    skippedInvalidCount: 0,
    message: '',
    warnings: [],
  };

  if (kind === 'REKAP_INAP' || kind === 'SEMONGKO') {
    for (const draft of rows) {
      if (!String(draft.namaPasien || '').trim()) {
        summary.skippedInvalidCount++;
        continue;
      }
      const noSep = String(draft.noSep || '-').trim() || '-';
      const periodYm = extractPeriodYmFromRecord(
        String(draft.tanggalAcuanKlaim || ''),
        String(draft.tanggalPulang || ''),
        String(draft.tanggalRegistrasi || ''),
        noSep
      );
      if (findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', periodYm)) {
        summary.skippedLockedCount++;
        continue;
      }
      const existingIdx =
        noSep !== '-'
          ? rm.inap.findIndex((r) => r.noSep.toUpperCase() === noSep.toUpperCase())
          : -1;
      if (existingIdx >= 0) {
        const old = rm.inap[existingIdx];
        const merged = makeRmInapRecord(
          {
            ...old,
            ...draft,
            // Preserve existing coding when Semongko only updates rooms/dates
            icd10: String(draft.icd10 || '').trim() || old.icd10,
            icd9: String(draft.icd9 || '').trim() || old.icd9,
            tarifInacbg: parseTarifNumber(draft.tarifInacbg) > 0 ? draft.tarifInacbg : old.tarifInacbg,
            sourceImport: kind === 'SEMONGKO' ? 'Semongko' : 'Excel Rekap',
          },
          user.namaLengkap,
          old
        );
        rm.inap[existingIdx] = merged;
        summary.updatedCount++;
        if (merged.statusKoding === 'Sudah') summary.alreadyCodedCount++;
        else summary.queuedUncodedCount++;
      } else {
        const created = makeRmInapRecord(
          { ...draft, sourceImport: kind === 'SEMONGKO' ? 'Semongko' : 'Excel Rekap' },
          user.namaLengkap
        );
        rm.inap.unshift(created);
        summary.insertedCount++;
        if (created.statusKoding === 'Sudah') summary.alreadyCodedCount++;
        else summary.queuedUncodedCount++;
      }
    }
    const dedup = markIgdToRanapDuplicates(rm.jalan, rm.inap);
    rm.jalan = dedup.updatedJalan;
    summary.excludedIgdToRanapCount = dedup.excludedCount;
  } else if (kind === 'REKAP_JALAN') {
    for (const draft of rows) {
      if (!String(draft.namaPasien || '').trim()) {
        summary.skippedInvalidCount++;
        continue;
      }
      const noSep = String(draft.noSep || '-').trim() || '-';
      const periodYm = extractPeriodYmFromRecord(
        String(draft.tanggalAcuanKlaim || ''),
        '',
        String(draft.tanggalRegistrasi || ''),
        noSep
      );
      if (findActiveLockForPeriod(rm.locks, 'CBGS_REGULER', periodYm)) {
        summary.skippedLockedCount++;
        continue;
      }
      const existingIdx =
        noSep !== '-'
          ? rm.jalan.findIndex((r) => r.noSep.toUpperCase() === noSep.toUpperCase())
          : -1;
      if (existingIdx >= 0) {
        const old = rm.jalan[existingIdx];
        const merged = makeRmJalanRecord(
          {
            ...old,
            ...draft,
            icd10: String(draft.icd10 || '').trim() || old.icd10,
            icd9: String(draft.icd9 || '').trim() || old.icd9,
            tarifInacbg: parseTarifNumber(draft.tarifInacbg) > 0 ? draft.tarifInacbg : old.tarifInacbg,
            sourceImport: 'Excel Rekap',
          },
          user.namaLengkap,
          old
        );
        rm.jalan[existingIdx] = merged;
        summary.updatedCount++;
        if (merged.statusKoding === 'Sudah') summary.alreadyCodedCount++;
        else summary.queuedUncodedCount++;
      } else {
        const created = makeRmJalanRecord({ ...draft, sourceImport: 'Excel Rekap' }, user.namaLengkap);
        rm.jalan.unshift(created);
        summary.insertedCount++;
        if (created.statusKoding === 'Sudah') summary.alreadyCodedCount++;
        else summary.queuedUncodedCount++;
      }
    }
    const dedup = markIgdToRanapDuplicates(rm.jalan, rm.inap);
    rm.jalan = dedup.updatedJalan;
    summary.excludedIgdToRanapCount = dedup.excludedCount;
  } else if (kind === 'TXT_EKLAIM') {
    // Prioritizes Pending Tahap 2 > Pending Tahap 1 WITHOUT overwriting regular claim sheets!
    for (const draft of rows) {
      const sep = extractCanonicalBpjsSep(draft.noSep) || String(draft.noSep || '').trim().toUpperCase();
      if (!sep || sep === '-') {
        summary.skippedInvalidCount++;
        continue;
      }
      const t2Idx = rm.pending.findIndex((p) => p.tahap === 'Tahap_2' && p.noSep.toUpperCase() === sep);
      const t1Idx = rm.pending.findIndex((p) => p.tahap === 'Tahap_1' && p.noSep.toUpperCase() === sep);
      const targetIdx = t2Idx >= 0 ? t2Idx : t1Idx;
      if (targetIdx < 0) {
        summary.warnings.push(`SEP ${sep} tidak ditemukan di Pending Tahap 1/2 (klaim reguler asli tidak ditimpa).`);
        summary.skippedInvalidCount++;
        continue;
      }
      const old = rm.pending[targetIdx];
      const scope = old.tahap === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
      if (findActiveLockForPeriod(rm.locks, scope, old.periodYm)) {
        summary.skippedLockedCount++;
        continue;
      }
      const nextIcd10 = normalizeIcdList(draft.icd10) || old.icd10;
      const nextIcd9 = normalizeIcdList(draft.icd9) || old.icd9;
      const nextTarif = parseTarifNumber(draft.tarifInacbg) || old.tarifInacbg;
      const nextRev = old.statusRevisi.includes('[TXT E-KLAIM REVISI]')
        ? old.statusRevisi
        : `${old.statusRevisi} [TXT E-KLAIM REVISI]`.trim();
      rm.pending[targetIdx] = {
        ...old,
        icd10: nextIcd10,
        icd9: nextIcd9,
        tarifInacbg: nextTarif,
        statusKoding: nextIcd10 ? 'Sudah' : 'Belum',
        statusRevisi: nextRev,
        updatedBy: user.namaLengkap,
        updatedAt: new Date().toISOString(),
      };
      summary.updatedCount++;
      if (nextIcd10) summary.alreadyCodedCount++;
      else summary.queuedUncodedCount++;
    }
  } else if (kind === 'PENDING_T1' || kind === 'PENDING_T2') {
    const stage = kind === 'PENDING_T2' ? 'Tahap_2' : 'Tahap_1';
    const scope = stage === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
    for (const draft of rows) {
      const noSep = String(draft.noSep || '-').trim() || '-';
      const periodYm = extractPeriodYmFromRecord(
        String(draft.tanggalAcuanKlaim || ''),
        String(draft.tanggalPulang || ''),
        String(draft.tanggalRegistrasi || ''),
        noSep
      );
      if (findActiveLockForPeriod(rm.locks, scope, periodYm)) {
        summary.skippedLockedCount++;
        continue;
      }
      const dup = noSep !== '-' && rm.pending.some((p) => p.tahap === stage && p.noSep.toUpperCase() === noSep.toUpperCase());
      if (dup) {
        summary.skippedDuplicateCount++;
        continue;
      }
      const icd10 = normalizeIcdList(draft.icd10 || '');
      const icd9 = normalizeIcdList(draft.icd9 || '');
      const tarif = parseTarifNumber(draft.tarifInacbg || 0);
      const created: RmClaimPending = {
        id: `RM-${stage === 'Tahap_2' ? 'PD2' : 'PD1'}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
        tahap: stage,
        jenisLayanan: draft.jenisLayanan === 'Rawat Inap' ? 'Rawat Inap' : 'Rawat Jalan',
        noSep,
        namaPasien: String(draft.namaPasien || `Pasien ${noSep}`).trim(),
        noRm: String(draft.noRm || '').trim(),
        namaRuangan: String(draft.namaRuangan || '').trim(),
        tanggalRegistrasi: normalizeRmDate(draft.tanggalRegistrasi || '', noSep),
        tanggalPulang: normalizeRmDate(draft.tanggalPulang || '', noSep),
        tanggalAcuanKlaim: normalizeRmDate(draft.tanggalAcuanKlaim || '', noSep),
        periodYm,
        namaDpjp: normalizeDpjpName(draft.namaDpjp || '', state.master.dokterList),
        icd10Asal: icd10,
        icd9Asal: icd9,
        tarifAsal: tarif,
        icd10,
        icd9,
        tarifInacbg: tarif,
        alasanPending: String(draft.alasanPending || '').trim(),
        statusRevisi: stage === 'Tahap_2' ? '[PENDING TAHAP 2]' : '',
        statusKoding: icd10 ? 'Sudah' : 'Belum',
        selesaiRevisi: false,
        catatan: String(draft.catatan || '').trim(),
        updatedBy: user.namaLengkap,
        updatedAt: new Date().toISOString(),
      };
      rm.pending.unshift(created);
      summary.insertedCount++;
      if (icd10) summary.alreadyCodedCount++;
      else summary.queuedUncodedCount++;
    }
  }

  summary.message = `Import ${kind}: ${summary.insertedCount} baru, ${summary.updatedCount} diperbarui (${summary.queuedUncodedCount} antrean Belum Dicoding, ${summary.alreadyCodedCount} Sudah Dicoding${summary.skippedLockedCount > 0 ? `, ${summary.skippedLockedCount} dilewati terkunci` : ''}).`;
  saveState(state);
  pushAudit(user, 'INSERT', 'rm_import', kind, 'RM', summary.message, null, summary as unknown as Record<string, unknown>);
  broadcastEvent('rm:updated', { action: 'imported', kind }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), summary });
});

// ---- RM Period Locks (ONLY SUPER_ADMIN) ----
app.post('/api/rm/locks', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRmLocks(user)) {
    res.status(403).json({ error: 'Hanya Super Admin yang dapat mengatur Kunci Periode.' });
    return;
  }
  const rm = ensureRmState();
  const b = (req.body || {}) as Record<string, unknown>;
  const rawScope = String(b.moduleScope || 'ALL') as RmLockModuleScope;
  const moduleScope: RmLockModuleScope = RM_LOCK_SCOPES.includes(rawScope) ? rawScope : 'ALL';
  const periodYm = normalizeLockPeriodYm(b.periodYm);
  if (!periodYm) {
    res.status(400).json({ error: 'Periode bulan (YYYY-MM) tidak valid.' });
    return;
  }
  const reason = String(b.reason || '').trim();
  if (!reason) {
    res.status(400).json({ error: 'Alasan penutupan periode wajib diisi.' });
    return;
  }
  const lockId = buildLockId(moduleScope, periodYm);
  const lock: RmDataLock = {
    lockId,
    moduleScope,
    periodYm,
    isLocked: b.isLocked !== false,
    reason,
    lockedBy: user.namaLengkap,
    lockedAt: new Date().toISOString(),
  };
  const existingIdx = rm.locks.findIndex((l) => l.lockId === lockId);
  if (existingIdx >= 0) rm.locks[existingIdx] = lock;
  else rm.locks.unshift(lock);
  saveState(state);
  pushAudit(user, 'UPDATE', 'rm_data_locks', lockId, 'RM', `${lock.isLocked ? 'Mengunci' : 'Membuka kunci'} periode ${formatPeriodYmLabel(periodYm)} (${moduleScope}): ${reason}`, null, lock as unknown as Record<string, unknown>);
  broadcastEvent('rm:updated', { action: 'lock_updated', id: lockId }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), lock, message: `Periode ${formatPeriodYmLabel(periodYm)} berhasil ${lock.isLocked ? 'dikunci' : 'dibuka'}.` });
});

app.patch('/api/rm/locks/:lockId', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRmLocks(user)) {
    res.status(403).json({ error: 'Hanya Super Admin yang dapat mengubah Kunci Periode.' });
    return;
  }
  const rm = ensureRmState();
  const lock = rm.locks.find((l) => l.lockId === decodeURIComponent(req.params.lockId));
  if (!lock) {
    res.status(404).json({ error: 'Aturan kunci periode tidak ditemukan.' });
    return;
  }
  lock.isLocked = req.body?.isLocked !== undefined ? Boolean(req.body.isLocked) : !lock.isLocked;
  if (req.body?.reason) lock.reason = String(req.body.reason).trim();
  lock.lockedBy = user.namaLengkap;
  lock.lockedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'UPDATE', 'rm_data_locks', lock.lockId, 'RM', `${lock.isLocked ? 'Mengunci' : 'Membuka kunci'} ${formatPeriodYmLabel(lock.periodYm)}`, null, lock as unknown as Record<string, unknown>);
  broadcastEvent('rm:updated', { action: 'lock_toggled', id: lock.lockId }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), lock, message: `Status kunci ${formatPeriodYmLabel(lock.periodYm)} diperbarui.` });
});

app.delete('/api/rm/locks/:lockId', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRmLocks(user)) {
    res.status(403).json({ error: 'Hanya Super Admin yang dapat menghapus aturan Kunci Periode.' });
    return;
  }
  const rm = ensureRmState();
  const targetId = decodeURIComponent(req.params.lockId);
  const idx = rm.locks.findIndex((l) => l.lockId === targetId);
  if (idx < 0) {
    res.status(404).json({ error: 'Aturan kunci periode tidak ditemukan.' });
    return;
  }
  const [removed] = rm.locks.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'rm_data_locks', targetId, 'RM', `Menghapus aturan kunci ${formatPeriodYmLabel(removed.periodYm)}`, removed as unknown as Record<string, unknown>, null);
  broadcastEvent('rm:updated', { action: 'lock_deleted', id: targetId }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), message: `Aturan kunci ${formatPeriodYmLabel(removed.periodYm)} dihapus.` });
});

app.post('/api/rm/reset', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRm(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit RM, Manajemen, atau Super Admin yang dapat mereset demo RM.' });
    return;
  }
  state.rm = createInitialRmSeed();
  saveState(state);
  pushAudit(user, 'UPDATE', 'rm_claims', 'RESET', 'RM', 'Mereset data demo modul Rekam Medis (RM) ke kondisi awal', null, null);
  broadcastEvent('rm:updated', { action: 'reset' }, 'RM');
  res.json({ ...buildRmBootstrapResponse(), message: 'Data simulasi Rekam Medis (RM) berhasil direset.' });
});

// ===================== MODUL INTENSIF & PERINATOLOGI (ICU/PICU/NICU/PERINA/HCU) =====================
function ensureIpiState(): IpiStateBundle {
  if (!state.ipi || !Array.isArray(state.ipi.beds) || state.ipi.beds.length === 0) {
    state.ipi = createInitialIpiSeed();
    saveState(state);
  } else if (Array.isArray(state.ipi.episodes)) {
    const needsUpgrade = state.ipi.episodes.some(
      (ep) => !ep.risikoJatuh || !ep.surveilansPpi || ep.keteranganBbl === undefined || ep.apgarMenit1 === undefined,
    );
    if (needsUpgrade) {
      state.ipi.episodes = state.ipi.episodes.map((ep) => normalizeIpiEpisode(ep));
      saveState(state);
    }
  }
  return state.ipi;
}

function buildIpiBootstrapResponse(): IpiBootstrapBundle {
  const ipi = ensureIpiState();
  const activeUnits = getActiveIpiUnits(ipi.beds);
  return {
    beds: ipi.beds,
    episodes: ipi.episodes,
    census: ipi.census,
    skpLogs: ipi.skpLogs,
    logs: ipi.logs,
    references: ipi.references,
    hcuActive: activeUnits.includes('HCU'),
    activeUnits,
    serverTime: new Date().toISOString(),
  };
}

function generateIpiEpisodeId(ipi: IpiStateBundle, tahun: string): string {
  const prefix = `IPI-${tahun}-`;
  let maxSeq = 0;
  ipi.episodes.forEach((ep) => {
    if (ep.idEpisode.startsWith(prefix)) {
      const n = parseInt(ep.idEpisode.slice(prefix.length), 10);
      if (!isNaN(n) && n > maxSeq) maxSeq = n;
    }
  });
  return `${prefix}${String(maxSeq + 1).padStart(5, '0')}`;
}

// Public Zero-PII TV endpoint (Slide ke-3 Layar TV Terpadu)
app.get('/api/public/ipi-tv', (_req, res) => {
  const ipi = ensureIpiState();
  res.json(buildIpiPublicTvPayload(ipi.beds, ipi.episodes, ipi.references));
});

app.get('/api/ipi/bootstrap', requireAuth, (req: AuthedRequest, res) => {
  if (!canAccessIpiModule(req.user!)) {
    res.status(403).json({ error: 'Akses terbatas untuk unit Intensif & Perinatologi (ICU/PICU/NICU/Perina), Manajemen, dan Super Admin.' });
    return;
  }
  res.json(buildIpiBootstrapResponse());
});

app.get('/api/ipi/check-readmission', requireAuth, (req: AuthedRequest, res) => {
  if (!canAccessIpiModule(req.user!)) {
    res.status(403).json({ error: 'Tidak memiliki akses ke modul Intensif & Perinatologi.' });
    return;
  }
  const ipi = ensureIpiState();
  const noRm = String(req.query.noRm || '').trim();
  const kodeUnit = String(req.query.kodeUnit || 'ICU').toUpperCase() as IpiUnitCode;
  const tglMasuk = normalizeIsoDate(String(req.query.tglMasuk || getTodayWibIso()));
  const jamMasuk = String(req.query.jamMasuk || getCurrentWibTime());
  res.json(detectIpiReadmission(ipi.episodes, noRm, kodeUnit, tglMasuk, jamMasuk));
});

// Admisi Pasien Adaptif
app.post('/api/ipi/episodes', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessIpiModule(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin melakukan admisi Intensif & Perinatologi.' });
    return;
  }
  const ipi = ensureIpiState();
  const b = (req.body || {}) as Record<string, unknown>;
  const idBed = String(b.idBed || '').trim();
  const bed = ipi.beds.find((x) => x.idBed === idBed);
  if (!bed || !bed.isActive) {
    res.status(400).json({ error: 'Bed tujuan tidak ditemukan atau sedang non-aktif.' });
    return;
  }
  if (bed.statusBed !== 'READY') {
    res.status(409).json({ error: `Bed ${bed.noBed} berstatus ${bed.statusBed}, bukan READY.` });
    return;
  }
  const noRm = String(b.noRm || '').trim().toUpperCase();
  const namaPasien = String(b.namaPasien || '').trim();
  if (!noRm || !namaPasien) {
    res.status(400).json({ error: 'No. RM dan Nama Pasien wajib diisi.' });
    return;
  }

  const tglMasuk = normalizeIsoDate(String(b.tglMasuk || getTodayWibIso()));
  const jamMasuk = String(b.jamMasuk || getCurrentWibTime()).slice(0, 5);
  const tahun = tglMasuk.slice(0, 4);
  const bulan = tglMasuk.slice(5, 7);
  const kodeUnit = bed.kodeUnit;
  const tglLahir = b.tanggalLahir ? normalizeIsoDate(String(b.tanggalLahir)) : '';
  const usia = calcIpiUsia(tglLahir, kodeUnit, tglMasuk);

  const readmCheck = detectIpiReadmission(ipi.episodes, noRm, kodeUnit, tglMasuk, jamMasuk);
  const confirmedSame = b.konfirmasiKasusSama !== false;
  const isReadmissionIcu72j = readmCheck.isReadmission && kodeUnit === 'ICU' && confirmedSame;
  const isReadmissionPicu48j = readmCheck.isReadmission && kodeUnit === 'PICU' && confirmedSame;

  const isNeo = kodeUnit === 'NICU' || kodeUnit === 'PERINA';
  const beratLahirGram =
    isNeo && b.beratLahirGram !== undefined && b.beratLahirGram !== '' && b.beratLahirGram !== null
      ? Number(b.beratLahirGram)
      : null;
  const kategoriBbl = isNeo && beratLahirGram ? calcIpiKategoriBbl(beratLahirGram) : 'N/A';
  const keteranganBbl = isNeo
    ? String(b.keteranganBbl || '').trim() || kategoriBbl
    : 'N/A';
  const parsedApgar = isNeo ? parseIpiApgarScores(String(b.apgar15 || '')) : { m1: null, m5: null };
  const apgarMenit1 = isNeo
    ? (b.apgarMenit1 !== undefined && b.apgarMenit1 !== '' && b.apgarMenit1 !== null
        ? Number(b.apgarMenit1)
        : parsedApgar.m1)
    : null;
  const apgarMenit5 = isNeo
    ? (b.apgarMenit5 !== undefined && b.apgarMenit5 !== '' && b.apgarMenit5 !== null
        ? Number(b.apgarMenit5)
        : parsedApgar.m5)
    : null;
  const apgar15 = isNeo
    ? (apgarMenit1 !== null || apgarMenit5 !== null
        ? `${apgarMenit1 ?? '-'}/${apgarMenit5 ?? '-'}`
        : String(b.apgar15 || ''))
    : 'N/A';

  const autoAsfiksia = isNeo && apgarMenit1 !== null && apgarMenit1 < 7;
  const kriteriaAsfiksiaApgar = isNeo
    ? String(b.kriteriaAsfiksiaApgar || (autoAsfiksia ? 'Iya' : 'Tidak'))
    : 'N/A';
  const kasusAsfiksia = isNeo
    ? String(b.kasusAsfiksia || (kriteriaAsfiksiaApgar === 'Iya' ? 'Ya' : 'Tidak'))
    : 'N/A';

  const alatBantuNapas = String(b.alatBantuNapas || 'Tanpa Alat');
  const pakaiVent = alatBantuNapas === 'Ventilator Mekanik';
  const tglMulaiVent = pakaiVent ? normalizeIsoDate(String(b.tglMulaiVentilator || tglMasuk)) : '';
  const idEpisode = generateIpiEpisodeId(ipi, tahun);

  const isBblrWeight = isNeo && beratLahirGram !== null && beratLahirGram < 2500;
  const eksklusiKongenital = isNeo ? Boolean(b.eksklusiKongenitalFatal) : false;
  const kriteriaInklusiBblr = isNeo
    ? String(b.kriteriaInklusiBblr || (isBblrWeight ? (eksklusiKongenital ? 'Eksklusi' : 'Inklusi') : 'N/A'))
    : 'N/A';
  const statusPenangananBblr = isNeo
    ? String(b.statusPenangananBblr || 'N/A')
    : 'N/A';
  const terpasangAlatNapasAsf = isNeo
    ? String(b.terpasangAlatNapasAsf || (kasusAsfiksia === 'Ya' ? (alatBantuNapas !== 'Tanpa Alat' ? 'Iya' : 'Tidak') : 'N/A'))
    : 'N/A';
  const kriteriaInklusiAsfiksia = isNeo
    ? String(b.kriteriaInklusiAsfiksia || (kasusAsfiksia === 'Ya' ? 'Inklusi' : 'N/A'))
    : 'N/A';

  const risikoJatuh = String(b.risikoJatuh || (kodeUnit === 'ICU' || kodeUnit === 'PICU' ? 'Tinggi' : 'Sedang'));
  const upayaCegahJatuh = String(b.upayaCegahJatuh || (risikoJatuh === 'Tinggi' ? 'Patuh' : 'N/A'));
  const identifikasiPasien = String(b.identifikasiPasien || 'Patuh');
  const jenisInsiden = String(b.jenisInsiden || 'Tidak Cedera');
  const sasaranKeselamatan = String(b.sasaranKeselamatan || 'Tidak Ada');
  const statusInfeksius = String(b.statusInfeksius || 'Non Infeksius');
  const surveilansPpi = String(b.surveilansPpi || (b.kejadianVapHais ? 'Ventilator Acquired Pneumonia' : 'Tidak Ada'));
  const kejadianVapHais = Boolean(b.kejadianVapHais) || surveilansPpi === 'Ventilator Acquired Pneumonia';

  const ep: IpiEpisode = {
    idEpisode,
    timestampInput: new Date().toISOString(),
    periodeBulan: bulan,
    periodeTriwulan: toIpiQuarter(bulan),
    tahun: Number(tahun),
    sifMasuk: (String(b.sifMasuk || detectActiveShift()) as ShiftCode),
    petugasInput: user.namaLengkap,
    kodeUnit,
    namaUnit: bed.namaUnit,
    idBed: bed.idBed,
    noBed: bed.noBed,
    tipeBed: bed.tipeBed,
    statusRawat: 'DIRAWAT',
    noRm,
    namaPasien,
    nik: String(b.nik || '').trim(),
    jenisKelamin: b.jenisKelamin === 'P' ? 'P' : 'L',
    tanggalLahir: tglLahir,
    usiaTeks: usia.usiaTeks,
    kategoriUsia: usia.kategoriUsia,
    jenisJaminan: String(b.jenisJaminan || 'BPJS Kesehatan'),
    asalMasuk: String(b.asalMasuk || 'IGD'),
    tglMasuk,
    jamMasuk,
    dpjpUtama: String(b.dpjpUtama || '').trim(),
    dpjpKonsulen: String(b.dpjpKonsulen || '').trim(),
    kodeIcd10: String(b.kodeIcd10 || '').trim().toUpperCase(),
    diagnosisMasuk: String(b.diagnosisMasuk || '').trim(),
    diagnosisKeluar: '',
    alatBantuNapas,
    tglMulaiVentilator: tglMulaiVent,
    tglLepasVentilator: '',
    totalHariVentilator: pakaiVent ? calcIpiDaysBetween(tglMulaiVent, getTodayWibIso()) : 0,
    pakaiInkubator: Boolean(b.pakaiInkubator),
    pakaiMonitor: b.pakaiMonitor !== false,
    kriteriaPrioritasIcu: kodeUnit === 'ICU' ? String(b.kriteriaPrioritasIcu || 'Prioritas 1') : 'N/A',
    skorApacheSofa: kodeUnit === 'ICU' ? String(b.skorApacheSofa || '') : 'N/A',
    isReadmissionIcu72j,
    jamSejakKeluarSebelumnya: readmCheck.isReadmission ? readmCheck.jamSelisih : null,
    kejadianJatuhCacat: Boolean(b.kejadianJatuhCacat),
    kondisiPindahRanap: 'N/A',
    isReadmissionPicu48j,
    alasanMasukKembali: String(b.alasanMasukKembali || '').trim(),
    dpjpSebelumnya:
      String(b.dpjpSebelumnya || '').trim() ||
      (isReadmissionIcu72j || isReadmissionPicu48j ? readmCheck.dpjpSebelumnya || '' : ''),
    beratLahirGram,
    kategoriBbl,
    keteranganBbl,
    statusPenangananBblr,
    kriteriaInklusiBblr,
    usiaGestasiMinggu: isNeo ? String(b.usiaGestasiMinggu || '') : 'N/A',
    apgarMenit1,
    kriteriaAsfiksiaApgar,
    terpasangAlatNapasAsf,
    apgarMenit5,
    kriteriaInklusiAsfiksia,
    apgar15,
    tempatLahir: isNeo ? String(b.tempatLahir || 'Dalam RSUD') : 'N/A',
    eksklusiKongenitalFatal: eksklusiKongenital,
    kasusAsfiksia,
    outcomeAsfiksia: isNeo ? String(b.outcomeAsfiksia || 'N/A') : 'N/A',
    pelaksanaanImd1Jam: kodeUnit === 'PERINA' ? String(b.pelaksanaanImd1Jam || 'Eksklusi') : 'N/A',
    pelaksanaanPmk: kodeUnit === 'PERINA' ? String(b.pelaksanaanPmk || 'Eksklusi') : 'N/A',
    edukasiAsiEksklusif: kodeUnit === 'PERINA' ? String(b.edukasiAsiEksklusif || 'Ya') : 'N/A',
    risikoJatuh,
    upayaCegahJatuh,
    identifikasiPasien,
    jenisInsiden,
    sasaranKeselamatan,
    statusInfeksius,
    surveilansPpi,
    tglKeluar: '',
    jamKeluar: '',
    caraKeluar: '',
    unitTujuanPindah: '',
    kategoriMeninggal: '',
    lamaDirawatLos: 0,
    kejadianVapHais,
    catatanKlinis: String(b.catatanKlinis || '').trim(),
  };

  ipi.episodes.unshift(ep);
  bed.statusBed = 'OCCUPIED';
  bed.activeEpisodeId = idEpisode;
  saveState(state);
  pushAudit(user, 'INSERT', 'ipi_episodes', idEpisode, 'ICU', `Admisi ${ep.namaPasien} ke ${bed.noBed} (${kodeUnit})`, null, ep as unknown as Record<string, unknown>);
  broadcastEvent('ipi:updated', { action: 'episode_created', id: idEpisode }, 'ICU');
  res.status(201).json({
    ...buildIpiBootstrapResponse(),
    episode: ep,
    message: `Pasien ${ep.namaPasien} berhasil masuk ke ${bed.noBed}${isReadmissionIcu72j || isReadmissionPicu48j ? ' (Ditandai Readmission)' : ''}.`,
  });
});

// Update Lengkap Episode Pasien (Aktif maupun Riwayat Keluar)
app.put('/api/ipi/episodes/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessIpiModule(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin memperbarui episode Intensif & Perinatologi.' });
    return;
  }
  const ipi = ensureIpiState();
  const idx = ipi.episodes.findIndex((e) => e.idEpisode === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Episode tidak ditemukan.' });
    return;
  }
  const old = normalizeIpiEpisode(ipi.episodes[idx]);
  const b = (req.body || {}) as Record<string, unknown>;
  const isNeo = old.kodeUnit === 'NICU' || old.kodeUnit === 'PERINA';

  const nextTglMasuk = b.tglMasuk !== undefined && String(b.tglMasuk).trim()
    ? normalizeIsoDate(String(b.tglMasuk))
    : old.tglMasuk;
  const nextJamMasuk = b.jamMasuk !== undefined && String(b.jamMasuk).trim()
    ? String(b.jamMasuk).slice(0, 5)
    : old.jamMasuk;
  const nextTglLahir = b.tanggalLahir !== undefined
    ? (String(b.tanggalLahir).trim() ? normalizeIsoDate(String(b.tanggalLahir)) : '')
    : old.tanggalLahir;
  const usia = calcIpiUsia(nextTglLahir, old.kodeUnit, nextTglMasuk);

  let nextBerat = old.beratLahirGram;
  let nextKatBbl = old.kategoriBbl;
  if (b.beratLahirGram !== undefined) {
    if (b.beratLahirGram === '' || b.beratLahirGram === null) {
      nextBerat = null;
      nextKatBbl = isNeo ? 'N/A' : old.kategoriBbl;
    } else {
      nextBerat = Number(b.beratLahirGram);
      nextKatBbl = isNeo && nextBerat ? calcIpiKategoriBbl(nextBerat) : 'N/A';
    }
  }
  const nextKetBbl = b.keteranganBbl !== undefined
    ? (String(b.keteranganBbl).trim() || nextKatBbl)
    : (b.beratLahirGram !== undefined ? nextKatBbl : old.keteranganBbl);

  const nextApgar1 = b.apgarMenit1 !== undefined
    ? (b.apgarMenit1 === '' || b.apgarMenit1 === null ? null : Number(b.apgarMenit1))
    : old.apgarMenit1;
  const nextApgar5 = b.apgarMenit5 !== undefined
    ? (b.apgarMenit5 === '' || b.apgarMenit5 === null ? null : Number(b.apgarMenit5))
    : old.apgarMenit5;
  const nextApgar15 = isNeo
    ? (nextApgar1 !== null || nextApgar5 !== null
        ? `${nextApgar1 ?? '-'}/${nextApgar5 ?? '-'}`
        : (b.apgar15 !== undefined ? String(b.apgar15) : old.apgar15))
    : 'N/A';

  const nextSurveilansPpi = b.surveilansPpi !== undefined
    ? String(b.surveilansPpi)
    : (b.kejadianVapHais === true && old.surveilansPpi === 'Tidak Ada'
        ? 'Ventilator Acquired Pneumonia'
        : old.surveilansPpi);
  const nextVapHais = b.kejadianVapHais !== undefined
    ? (Boolean(b.kejadianVapHais) || nextSurveilansPpi === 'Ventilator Acquired Pneumonia')
    : (nextSurveilansPpi === 'Ventilator Acquired Pneumonia' ? true : (b.surveilansPpi !== undefined ? false : old.kejadianVapHais));

  const nextRisikoJatuh = b.risikoJatuh !== undefined ? String(b.risikoJatuh) : old.risikoJatuh;
  const nextUpayaCegahJatuh = b.upayaCegahJatuh !== undefined
    ? String(b.upayaCegahJatuh)
    : (nextRisikoJatuh === 'Tinggi' && old.upayaCegahJatuh === 'N/A' ? 'Patuh' : old.upayaCegahJatuh);

  const updated: IpiEpisode = {
    ...old,
    tglMasuk: nextTglMasuk,
    jamMasuk: nextJamMasuk,
    periodeBulan: nextTglMasuk.slice(5, 7),
    periodeTriwulan: toIpiQuarter(nextTglMasuk.slice(5, 7)),
    tahun: Number(nextTglMasuk.slice(0, 4)),
    sifMasuk: b.sifMasuk !== undefined ? (String(b.sifMasuk) as ShiftCode) : old.sifMasuk,
    noRm: b.noRm !== undefined && String(b.noRm).trim() ? String(b.noRm).trim().toUpperCase() : old.noRm,
    namaPasien: b.namaPasien !== undefined && String(b.namaPasien).trim() ? String(b.namaPasien).trim() : old.namaPasien,
    nik: b.nik !== undefined ? String(b.nik).trim() : old.nik,
    jenisKelamin: b.jenisKelamin !== undefined ? (b.jenisKelamin === 'P' ? 'P' : 'L') : old.jenisKelamin,
    tanggalLahir: nextTglLahir,
    usiaTeks: usia.usiaTeks,
    kategoriUsia: usia.kategoriUsia,
    jenisJaminan: b.jenisJaminan !== undefined ? String(b.jenisJaminan) : old.jenisJaminan,
    asalMasuk: b.asalMasuk !== undefined ? String(b.asalMasuk) : old.asalMasuk,
    dpjpUtama: b.dpjpUtama !== undefined ? String(b.dpjpUtama) : old.dpjpUtama,
    dpjpKonsulen: b.dpjpKonsulen !== undefined ? String(b.dpjpKonsulen) : old.dpjpKonsulen,
    kodeIcd10: b.kodeIcd10 !== undefined ? String(b.kodeIcd10).trim().toUpperCase() : old.kodeIcd10,
    diagnosisMasuk: b.diagnosisMasuk !== undefined ? String(b.diagnosisMasuk).trim() : old.diagnosisMasuk,
    diagnosisKeluar: b.diagnosisKeluar !== undefined ? String(b.diagnosisKeluar).trim() : old.diagnosisKeluar,
    alatBantuNapas: b.alatBantuNapas !== undefined ? String(b.alatBantuNapas) : old.alatBantuNapas,
    tglMulaiVentilator: b.tglMulaiVentilator !== undefined ? (b.tglMulaiVentilator ? normalizeIsoDate(String(b.tglMulaiVentilator)) : '') : old.tglMulaiVentilator,
    tglLepasVentilator: b.tglLepasVentilator !== undefined ? (b.tglLepasVentilator ? normalizeIsoDate(String(b.tglLepasVentilator)) : '') : old.tglLepasVentilator,
    pakaiInkubator: b.pakaiInkubator !== undefined ? Boolean(b.pakaiInkubator) : old.pakaiInkubator,
    pakaiMonitor: b.pakaiMonitor !== undefined ? Boolean(b.pakaiMonitor) : old.pakaiMonitor,
    kriteriaPrioritasIcu: b.kriteriaPrioritasIcu !== undefined ? String(b.kriteriaPrioritasIcu) : old.kriteriaPrioritasIcu,
    skorApacheSofa: b.skorApacheSofa !== undefined ? String(b.skorApacheSofa) : old.skorApacheSofa,
    isReadmissionIcu72j: b.isReadmissionIcu72j !== undefined ? Boolean(b.isReadmissionIcu72j) : old.isReadmissionIcu72j,
    kejadianJatuhCacat: b.kejadianJatuhCacat !== undefined ? Boolean(b.kejadianJatuhCacat) : old.kejadianJatuhCacat,
    kondisiPindahRanap: b.kondisiPindahRanap !== undefined ? String(b.kondisiPindahRanap) : old.kondisiPindahRanap,
    isReadmissionPicu48j: b.isReadmissionPicu48j !== undefined ? Boolean(b.isReadmissionPicu48j) : old.isReadmissionPicu48j,
    alasanMasukKembali: b.alasanMasukKembali !== undefined ? String(b.alasanMasukKembali).trim() : old.alasanMasukKembali,
    dpjpSebelumnya: b.dpjpSebelumnya !== undefined ? String(b.dpjpSebelumnya).trim() : old.dpjpSebelumnya,
    kejadianVapHais: nextVapHais,
    beratLahirGram: nextBerat,
    kategoriBbl: nextKatBbl,
    keteranganBbl: nextKetBbl,
    statusPenangananBblr: b.statusPenangananBblr !== undefined ? String(b.statusPenangananBblr) : old.statusPenangananBblr,
    kriteriaInklusiBblr: b.kriteriaInklusiBblr !== undefined ? String(b.kriteriaInklusiBblr) : old.kriteriaInklusiBblr,
    usiaGestasiMinggu: b.usiaGestasiMinggu !== undefined ? String(b.usiaGestasiMinggu) : old.usiaGestasiMinggu,
    apgarMenit1: nextApgar1,
    kriteriaAsfiksiaApgar: b.kriteriaAsfiksiaApgar !== undefined ? String(b.kriteriaAsfiksiaApgar) : old.kriteriaAsfiksiaApgar,
    terpasangAlatNapasAsf: b.terpasangAlatNapasAsf !== undefined ? String(b.terpasangAlatNapasAsf) : old.terpasangAlatNapasAsf,
    apgarMenit5: nextApgar5,
    kriteriaInklusiAsfiksia: b.kriteriaInklusiAsfiksia !== undefined ? String(b.kriteriaInklusiAsfiksia) : old.kriteriaInklusiAsfiksia,
    apgar15: nextApgar15,
    tempatLahir: b.tempatLahir !== undefined ? String(b.tempatLahir) : old.tempatLahir,
    eksklusiKongenitalFatal: b.eksklusiKongenitalFatal !== undefined ? Boolean(b.eksklusiKongenitalFatal) : old.eksklusiKongenitalFatal,
    kasusAsfiksia: b.kasusAsfiksia !== undefined ? String(b.kasusAsfiksia) : old.kasusAsfiksia,
    outcomeAsfiksia: b.outcomeAsfiksia !== undefined ? String(b.outcomeAsfiksia) : old.outcomeAsfiksia,
    pelaksanaanImd1Jam: b.pelaksanaanImd1Jam !== undefined ? String(b.pelaksanaanImd1Jam) : old.pelaksanaanImd1Jam,
    pelaksanaanPmk: b.pelaksanaanPmk !== undefined ? String(b.pelaksanaanPmk) : old.pelaksanaanPmk,
    edukasiAsiEksklusif: b.edukasiAsiEksklusif !== undefined ? String(b.edukasiAsiEksklusif) : old.edukasiAsiEksklusif,
    risikoJatuh: nextRisikoJatuh,
    upayaCegahJatuh: nextUpayaCegahJatuh,
    identifikasiPasien: b.identifikasiPasien !== undefined ? String(b.identifikasiPasien) : old.identifikasiPasien,
    jenisInsiden: b.jenisInsiden !== undefined ? String(b.jenisInsiden) : old.jenisInsiden,
    sasaranKeselamatan: b.sasaranKeselamatan !== undefined ? String(b.sasaranKeselamatan) : old.sasaranKeselamatan,
    statusInfeksius: b.statusInfeksius !== undefined ? String(b.statusInfeksius) : old.statusInfeksius,
    surveilansPpi: nextSurveilansPpi,
    catatanKlinis: b.catatanKlinis !== undefined ? String(b.catatanKlinis) : old.catatanKlinis,
  };

  if (updated.eksklusiKongenitalFatal && updated.kriteriaInklusiBblr === 'Inklusi') {
    updated.kriteriaInklusiBblr = 'Eksklusi';
  }

  // Izinkan koreksi data kepulangan untuk pasien riwayat (non-DIRAWAT)
  if (old.statusRawat !== 'DIRAWAT') {
    if (b.tglKeluar !== undefined) {
      updated.tglKeluar = b.tglKeluar ? normalizeIsoDate(String(b.tglKeluar)) : old.tglKeluar;
    }
    if (b.jamKeluar !== undefined) {
      updated.jamKeluar = String(b.jamKeluar).slice(0, 5);
    }
    if (b.unitTujuanPindah !== undefined) {
      updated.unitTujuanPindah = String(b.unitTujuanPindah).trim();
    }
    if (b.caraKeluar !== undefined && String(b.caraKeluar).trim()) {
      const ck = String(b.caraKeluar).trim();
      updated.caraKeluar = ck;
      if (ck === 'Meninggal < 48 Jam') {
        updated.statusRawat = 'MENINGGAL';
        updated.kategoriMeninggal = '<48 Jam';
      } else if (ck === 'Meninggal >= 48 Jam') {
        updated.statusRawat = 'MENINGGAL';
        updated.kategoriMeninggal = '>=48 Jam';
      } else if (ck === 'Dirujuk RS Lain') {
        updated.statusRawat = 'DIRUJUK';
        updated.kategoriMeninggal = '';
      } else if (ck === 'Pindah Ruang Rawat Inap') {
        updated.statusRawat = 'PINDAH_RANAP';
        updated.kategoriMeninggal = '';
      } else if (ck.includes('Pindah')) {
        updated.statusRawat = 'PINDAH_UNIT';
        updated.kategoriMeninggal = '';
      } else {
        updated.statusRawat = 'PULANG';
        updated.kategoriMeninggal = '';
      }
    }
    if (updated.tglKeluar) {
      updated.lamaDirawatLos = calcIpiDaysBetween(updated.tglMasuk, updated.tglKeluar);
    }
  }

  if (updated.alatBantuNapas === 'Ventilator Mekanik' && !updated.tglMulaiVentilator) {
    updated.tglMulaiVentilator = updated.tglMasuk || getTodayWibIso();
  }
  if (updated.tglMulaiVentilator) {
    const endVent = updated.tglLepasVentilator || updated.tglKeluar || getTodayWibIso();
    updated.totalHariVentilator = calcIpiDaysBetween(updated.tglMulaiVentilator, endVent);
  } else {
    updated.totalHariVentilator = 0;
  }

  ipi.episodes[idx] = updated;
  saveState(state);
  pushAudit(user, 'UPDATE', 'ipi_episodes', updated.idEpisode, 'ICU', `Update data episode ${updated.namaPasien} (${updated.noBed})`, old as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
  broadcastEvent('ipi:updated', { action: 'episode_updated', id: updated.idEpisode }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), episode: updated, message: `Data episode ${updated.namaPasien} berhasil diperbarui.` });
});

// Mutasi 1-Klik Step-Up / Step-Down
app.post('/api/ipi/episodes/:id/mutasi', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessIpiModule(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mutasi pasien.' });
    return;
  }
  const ipi = ensureIpiState();
  const oldEp = ipi.episodes.find((e) => e.idEpisode === req.params.id);
  if (!oldEp) {
    res.status(404).json({ error: 'Episode sumber tidak ditemukan.' });
    return;
  }
  if (oldEp.statusRawat !== 'DIRAWAT' && oldEp.statusRawat !== 'RENCANA_PINDAH') {
    res.status(400).json({ error: 'Hanya pasien berstatus aktif yang dapat dimutasi.' });
    return;
  }
  const b = (req.body || {}) as Record<string, unknown>;
  const targetBed = ipi.beds.find((x) => x.idBed === String(b.targetIdBed || b.targetBedId || ''));
  if (!targetBed || !targetBed.isActive || targetBed.statusBed !== 'READY') {
    res.status(409).json({ error: 'Bed tujuan tidak tersedia atau belum READY.' });
    return;
  }
  const oldBed = ipi.beds.find((x) => x.idBed === oldEp.idBed);
  const tglMutasi = normalizeIsoDate(String(b.tglMutasi || getTodayWibIso()));
  const jamMutasi = String(b.jamMutasi || getCurrentWibTime()).slice(0, 5);
  const alasan = String(b.alasan || 'Step-Up / Step-Down').trim();

  // 1. Tutup episode lama & ubah bed lama -> CLEANING
  oldEp.statusRawat = 'PINDAH_UNIT';
  oldEp.tglKeluar = tglMutasi;
  oldEp.jamKeluar = jamMutasi;
  oldEp.diagnosisKeluar = oldEp.diagnosisMasuk;
  oldEp.caraKeluar =
    targetBed.kodeUnit === 'NICU' || targetBed.kodeUnit === 'PERINA'
      ? 'Pindah NICU / Perinatologi'
      : `Pindah Unit Intensif (${targetBed.kodeUnit})`;
  oldEp.unitTujuanPindah = `${targetBed.namaUnit} (${targetBed.noBed})`;
  oldEp.lamaDirawatLos = calcIpiDaysBetween(oldEp.tglMasuk, tglMutasi);
  if (oldEp.tglMulaiVentilator && !oldEp.tglLepasVentilator) {
    oldEp.tglLepasVentilator = tglMutasi;
    oldEp.totalHariVentilator = calcIpiDaysBetween(oldEp.tglMulaiVentilator, tglMutasi);
  }
  if (oldEp.kodeUnit === 'NICU' && oldEp.kasusAsfiksia === 'Ya' && oldEp.outcomeAsfiksia === 'N/A') {
    oldEp.outcomeAsfiksia = 'Berhasil';
  }
  if (oldEp.kodeUnit === 'NICU' && oldEp.beratLahirGram !== null && oldEp.beratLahirGram < 2500 && oldEp.statusPenangananBblr === 'N/A') {
    oldEp.statusPenangananBblr = 'Berhasil';
  }
  oldEp.catatanKlinis = `${oldEp.catatanKlinis ? `${oldEp.catatanKlinis} | ` : ''}Mutasi ke ${targetBed.noBed}: ${alasan}`;
  if (oldBed) {
    oldBed.statusBed = 'CLEANING';
    oldBed.activeEpisodeId = '';
  }

  // 2. Buat episode lanjutan otomatis di unit tujuan
  const tahun = tglMutasi.slice(0, 4);
  const bulan = tglMutasi.slice(5, 7);
  const newId = generateIpiEpisodeId(ipi, tahun);
  const asalLabel =
    oldEp.kodeUnit === 'NICU'
      ? 'NICU (Step-Down)'
      : oldEp.kodeUnit === 'PERINA'
        ? 'Perinatologi (Step-Up)'
        : `Mutasi dari ${oldEp.kodeUnit}`;
  const isTargetNeo = targetBed.kodeUnit === 'NICU' || targetBed.kodeUnit === 'PERINA';
  const isOldBblr = oldEp.beratLahirGram !== null && oldEp.beratLahirGram < 2500;
  const newAlat = targetBed.kodeUnit === 'PERINA' ? 'O2 Kanul/NRM' : oldEp.alatBantuNapas;
  const pakaiVentBaru = newAlat === 'Ventilator Mekanik';

  const newEp: IpiEpisode = {
    ...oldEp,
    idEpisode: newId,
    timestampInput: new Date().toISOString(),
    periodeBulan: bulan,
    periodeTriwulan: toIpiQuarter(bulan),
    tahun: Number(tahun),
    sifMasuk: detectActiveShift(),
    petugasInput: user.namaLengkap,
    kodeUnit: targetBed.kodeUnit,
    namaUnit: targetBed.namaUnit,
    idBed: targetBed.idBed,
    noBed: targetBed.noBed,
    tipeBed: targetBed.tipeBed,
    statusRawat: 'DIRAWAT',
    usiaTeks: calcIpiUsia(oldEp.tanggalLahir, targetBed.kodeUnit, tglMutasi).usiaTeks,
    asalMasuk: asalLabel,
    tglMasuk: tglMutasi,
    jamMasuk: jamMutasi,
    dpjpUtama: b.dpjpUtama !== undefined && String(b.dpjpUtama).trim() ? String(b.dpjpUtama).trim() : oldEp.dpjpUtama,
    diagnosisKeluar: '',
    alatBantuNapas: newAlat,
    tglMulaiVentilator: pakaiVentBaru ? tglMutasi : '',
    tglLepasVentilator: '',
    totalHariVentilator: pakaiVentBaru ? 1 : 0,
    kriteriaPrioritasIcu: targetBed.kodeUnit === 'ICU' ? 'Prioritas 1' : 'N/A',
    skorApacheSofa: targetBed.kodeUnit === 'ICU' ? '' : 'N/A',
    isReadmissionIcu72j: false,
    jamSejakKeluarSebelumnya: null,
    kejadianJatuhCacat: false,
    kondisiPindahRanap: 'N/A',
    isReadmissionPicu48j: false,
    alasanMasukKembali: '',
    dpjpSebelumnya: '',
    beratLahirGram: isTargetNeo ? oldEp.beratLahirGram : null,
    kategoriBbl: isTargetNeo ? oldEp.kategoriBbl : 'N/A',
    keteranganBbl: isTargetNeo ? oldEp.keteranganBbl : 'N/A',
    statusPenangananBblr: isTargetNeo ? oldEp.statusPenangananBblr : 'N/A',
    kriteriaInklusiBblr: isTargetNeo ? oldEp.kriteriaInklusiBblr : 'N/A',
    usiaGestasiMinggu: isTargetNeo ? oldEp.usiaGestasiMinggu : 'N/A',
    apgarMenit1: isTargetNeo ? oldEp.apgarMenit1 : null,
    kriteriaAsfiksiaApgar: isTargetNeo ? oldEp.kriteriaAsfiksiaApgar : 'N/A',
    terpasangAlatNapasAsf: isTargetNeo ? oldEp.terpasangAlatNapasAsf : 'N/A',
    apgarMenit5: isTargetNeo ? oldEp.apgarMenit5 : null,
    kriteriaInklusiAsfiksia: isTargetNeo ? oldEp.kriteriaInklusiAsfiksia : 'N/A',
    apgar15: isTargetNeo ? oldEp.apgar15 : 'N/A',
    tempatLahir: isTargetNeo ? oldEp.tempatLahir : 'N/A',
    eksklusiKongenitalFatal: isTargetNeo ? oldEp.eksklusiKongenitalFatal : false,
    kasusAsfiksia: isTargetNeo ? oldEp.kasusAsfiksia || 'Tidak' : 'N/A',
    outcomeAsfiksia: 'N/A',
    pelaksanaanImd1Jam: targetBed.kodeUnit === 'PERINA' ? 'Eksklusi' : 'N/A',
    pelaksanaanPmk:
      targetBed.kodeUnit === 'PERINA'
        ? isOldBblr
          ? 'Ya'
          : 'Eksklusi'
        : 'N/A',
    edukasiAsiEksklusif: targetBed.kodeUnit === 'PERINA' ? 'Ya' : 'N/A',
    risikoJatuh: oldEp.risikoJatuh || (targetBed.kodeUnit === 'ICU' || targetBed.kodeUnit === 'PICU' ? 'Tinggi' : 'Sedang'),
    upayaCegahJatuh: oldEp.upayaCegahJatuh || 'Patuh',
    identifikasiPasien: oldEp.identifikasiPasien || 'Patuh',
    jenisInsiden: 'Tidak Cedera',
    sasaranKeselamatan: 'Tidak Ada',
    statusInfeksius: oldEp.statusInfeksius || 'Non Infeksius',
    surveilansPpi: 'Tidak Ada',
    tglKeluar: '',
    jamKeluar: '',
    caraKeluar: '',
    unitTujuanPindah: '',
    kategoriMeninggal: '',
    lamaDirawatLos: 0,
    kejadianVapHais: false,
    catatanKlinis: `Lanjutan dari ${oldEp.noBed} (${oldEp.idEpisode}). ${alasan}`,
    parentEpisodeId: oldEp.idEpisode,
  };

  ipi.episodes.unshift(newEp);
  targetBed.statusBed = 'OCCUPIED';
  targetBed.activeEpisodeId = newId;
  saveState(state);
  pushAudit(user, 'UPDATE', 'ipi_episodes', newId, 'ICU', `Mutasi 1-klik ${oldEp.namaPasien}: ${oldEp.noBed} -> ${targetBed.noBed}`, null, { oldEpisodeId: oldEp.idEpisode, newEpisodeId: newId });
  broadcastEvent('ipi:updated', { action: 'episode_mutasi', id: newId }, 'ICU');
  res.json({
    ...buildIpiBootstrapResponse(),
    newEpisode: newEp,
    message: `Mutasi 1-klik berhasil: ${oldEp.namaPasien} dipindah dari ${oldEp.noBed} ke ${targetBed.noBed}. Bed lama kini CLEANING.`,
  });
});

// Discharge Pasien
app.post('/api/ipi/episodes/:id/discharge', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessIpiModule(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin memulangkan pasien.' });
    return;
  }
  const ipi = ensureIpiState();
  const ep = ipi.episodes.find((e) => e.idEpisode === req.params.id);
  if (!ep) {
    res.status(404).json({ error: 'Episode tidak ditemukan.' });
    return;
  }
  const b = (req.body || {}) as Record<string, unknown>;
  const caraKeluar = String(b.caraKeluar || '').trim();
  if (!caraKeluar) {
    res.status(400).json({ error: 'Cara Keluar wajib dipilih.' });
    return;
  }
  if (ep.kodeUnit === 'PICU' && caraKeluar === 'Pindah Ruang Rawat Inap') {
    const kondisi = String(b.kondisiPindahRanap || '').trim();
    if (!kondisi || kondisi === 'N/A') {
      res.status(400).json({ error: 'Untuk pasien PICU pindah ke Rawat Inap, Kondisi Stabil / Belum Stabil wajib dipilih.' });
      return;
    }
    ep.kondisiPindahRanap = kondisi;
  }
  if (ep.kodeUnit === 'NICU' && (ep.kasusAsfiksia === 'Ya' || ep.kriteriaAsfiksiaApgar === 'Iya')) {
    const out = String(b.outcomeAsfiksia || '').trim();
    if (!out || out === 'N/A') {
      res.status(400).json({ error: 'Untuk kasus Asfiksia di NICU, Outcome Asfiksia wajib dikonfirmasi.' });
      return;
    }
    ep.outcomeAsfiksia = out;
  }

  // Konfirmasi outcome neonatal (NICU & PERINA)
  if (ep.kodeUnit === 'NICU' || ep.kodeUnit === 'PERINA') {
    if (b.statusPenangananBblr !== undefined) ep.statusPenangananBblr = String(b.statusPenangananBblr);
    if (b.kriteriaInklusiBblr !== undefined) ep.kriteriaInklusiBblr = String(b.kriteriaInklusiBblr);
    if (b.kriteriaInklusiAsfiksia !== undefined) ep.kriteriaInklusiAsfiksia = String(b.kriteriaInklusiAsfiksia);
    if (b.terpasangAlatNapasAsf !== undefined) ep.terpasangAlatNapasAsf = String(b.terpasangAlatNapasAsf);
    if (b.outcomeAsfiksia !== undefined && String(b.outcomeAsfiksia).trim()) ep.outcomeAsfiksia = String(b.outcomeAsfiksia);
    if (b.pelaksanaanImd1Jam !== undefined) ep.pelaksanaanImd1Jam = String(b.pelaksanaanImd1Jam);
    if (b.pelaksanaanPmk !== undefined) ep.pelaksanaanPmk = String(b.pelaksanaanPmk);
    if (b.edukasiAsiEksklusif !== undefined) ep.edukasiAsiEksklusif = String(b.edukasiAsiEksklusif);
  }

  const tglKeluar = normalizeIsoDate(String(b.tglKeluar || getTodayWibIso()));
  const jamKeluar = String(b.jamKeluar || getCurrentWibTime()).slice(0, 5);
  ep.tglKeluar = tglKeluar;
  ep.jamKeluar = jamKeluar;
  ep.diagnosisKeluar = String(b.diagnosisKeluar || ep.diagnosisMasuk).trim();
  ep.caraKeluar = caraKeluar;
  ep.unitTujuanPindah = String(b.unitTujuanPindah || '').trim();
  ep.lamaDirawatLos = calcIpiDaysBetween(ep.tglMasuk, tglKeluar);

  if (caraKeluar === 'Meninggal < 48 Jam') {
    ep.statusRawat = 'MENINGGAL';
    ep.kategoriMeninggal = '<48 Jam';
  } else if (caraKeluar === 'Meninggal >= 48 Jam') {
    ep.statusRawat = 'MENINGGAL';
    ep.kategoriMeninggal = '>=48 Jam';
  } else if (caraKeluar === 'Dirujuk RS Lain') {
    ep.statusRawat = 'DIRUJUK';
    ep.kategoriMeninggal = '';
  } else if (caraKeluar === 'Pindah Ruang Rawat Inap') {
    ep.statusRawat = 'PINDAH_RANAP';
    ep.kategoriMeninggal = '';
  } else {
    ep.statusRawat = 'PULANG';
    ep.kategoriMeninggal = '';
  }

  if (ep.tglMulaiVentilator) {
    if (!ep.tglLepasVentilator) ep.tglLepasVentilator = tglKeluar;
    ep.totalHariVentilator = calcIpiDaysBetween(ep.tglMulaiVentilator, ep.tglLepasVentilator);
  }
  if (b.catatanKlinis) {
    ep.catatanKlinis = `${ep.catatanKlinis ? `${ep.catatanKlinis} | ` : ''}${String(b.catatanKlinis).trim()}`;
  }

  const bed = ipi.beds.find((x) => x.idBed === ep.idBed && x.activeEpisodeId === ep.idEpisode);
  if (bed) {
    bed.statusBed = 'CLEANING';
    bed.activeEpisodeId = '';
  }

  saveState(state);
  pushAudit(user, 'UPDATE', 'ipi_episodes', ep.idEpisode, 'ICU', `Discharge ${ep.namaPasien} (${caraKeluar}) · Bed ${ep.noBed} CLEANING`, null, ep as unknown as Record<string, unknown>);
  broadcastEvent('ipi:updated', { action: 'episode_discharged', id: ep.idEpisode }, 'ICU');
  res.json({
    ...buildIpiBootstrapResponse(),
    message: `Pasien ${ep.namaPasien} selesai (${caraKeluar}). Bed ${ep.noBed} kini berstatus CLEANING.`,
  });
});

app.delete('/api/ipi/episodes/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIpiMaster(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit Intensif, Manajemen, atau Super Admin yang dapat menghapus episode.' });
    return;
  }
  const ipi = ensureIpiState();
  const idx = ipi.episodes.findIndex((e) => e.idEpisode === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Episode tidak ditemukan.' });
    return;
  }
  const [removed] = ipi.episodes.splice(idx, 1);
  const bed = ipi.beds.find((x) => x.activeEpisodeId === removed.idEpisode);
  if (bed) {
    bed.statusBed = 'READY';
    bed.activeEpisodeId = '';
  }
  saveState(state);
  pushAudit(user, 'DELETE', 'ipi_episodes', removed.idEpisode, 'ICU', `Menghapus episode ${removed.namaPasien} (${removed.noBed})`, removed as unknown as Record<string, unknown>, null);
  broadcastEvent('ipi:updated', { action: 'episode_deleted', id: removed.idEpisode }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), message: `Episode ${removed.idEpisode} berhasil dihapus.` });
});

// Bed Status & Master Bed CRUD + Saklar HCU
app.patch('/api/ipi/beds/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessIpiModule(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mengubah status bed.' });
    return;
  }
  const ipi = ensureIpiState();
  const bed = ipi.beds.find((b) => b.idBed === req.params.id);
  if (!bed) {
    res.status(404).json({ error: 'Bed tidak ditemukan.' });
    return;
  }
  const nextStatus = String(req.body?.statusBed || '').toUpperCase() as IpiBedStatus;
  if (!['READY', 'CLEANING', 'MAINTENANCE'].includes(nextStatus)) {
    res.status(400).json({ error: 'Status bed tidak valid.' });
    return;
  }
  if (bed.statusBed === 'OCCUPIED') {
    res.status(409).json({ error: `Bed ${bed.noBed} sedang ditempati pasien aktif. Lakukan Discharge atau Mutasi terlebih dahulu.` });
    return;
  }
  bed.statusBed = nextStatus;
  if (nextStatus === 'READY') bed.activeEpisodeId = '';
  if (req.body?.catatanBed !== undefined) bed.catatanBed = String(req.body.catatanBed);
  saveState(state);
  pushAudit(user, 'UPDATE', 'ipi_beds', bed.idBed, 'ICU', `Status bed ${bed.noBed} -> ${nextStatus}`, null, bed as unknown as Record<string, unknown>);
  broadcastEvent('ipi:updated', { action: 'bed_status', id: bed.idBed }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), message: `Status bed ${bed.noBed} diubah menjadi ${nextStatus}.` });
});

app.post('/api/ipi/hcu-toggle', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIpiMaster(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit Intensif, Manajemen, atau Super Admin yang dapat mengatur saklar ekspansi HCU.' });
    return;
  }
  const ipi = ensureIpiState();
  const activate = Boolean(req.body?.activate);
  const hcuBeds = ipi.beds.filter((b) => b.kodeUnit === 'HCU');
  if (!activate && hcuBeds.some((b) => b.statusBed === 'OCCUPIED')) {
    res.status(409).json({ error: 'Tidak dapat menonaktifkan HCU karena masih terdapat bed HCU berstatus OCCUPIED. Pulangkan atau mutasikan pasien terlebih dahulu.' });
    return;
  }
  hcuBeds.forEach((b) => {
    b.isActive = activate;
  });
  saveState(state);
  pushAudit(user, 'UPDATE', 'ipi_beds', 'HCU_TOGGLE', 'ICU', `${activate ? 'Mengaktifkan' : 'Menonaktifkan'} 5 Bed Ekspansi HCU Lantai 4`, null, { activate });
  broadcastEvent('ipi:updated', { action: 'hcu_toggled', activate }, 'ICU');
  res.json({
    ...buildIpiBootstrapResponse(),
    message: activate
      ? '5 Bed Ekspansi HCU Lantai 4 AKTIF — otomatis masuk Bed Board, Layar TV & pembagi BOR.'
      : '5 Bed Ekspansi HCU Lantai 4 dinonaktifkan (kembali ke kapasitas standar 19 bed).',
  });
});

app.post('/api/ipi/beds', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIpiMaster(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin menambah Master Bed.' });
    return;
  }
  const ipi = ensureIpiState();
  const b = (req.body || {}) as Record<string, unknown>;
  const kodeUnit = String(b.kodeUnit || 'ICU').toUpperCase() as IpiUnitCode;
  const noBed = String(b.noBed || '').trim().toUpperCase();
  if (!noBed) {
    res.status(400).json({ error: 'Nomor Bed wajib diisi.' });
    return;
  }
  if (ipi.beds.some((x) => x.noBed.toUpperCase() === noBed)) {
    res.status(409).json({ error: `Nomor bed ${noBed} sudah terdaftar.` });
    return;
  }
  const bed: IpiBed = {
    idBed: `BED-${noBed.replace(/[^A-Z0-9-]/g, '')}-${Date.now().toString(36).slice(-3).toUpperCase()}`,
    kodeUnit,
    namaUnit: IPI_UNIT_LABELS[kodeUnit] || kodeUnit,
    lantai: String(b.lantai || 'Lantai 3').trim(),
    tipeBed: String(b.tipeBed || 'Reguler').trim(),
    noBed,
    isActive: b.isActive !== undefined ? Boolean(b.isActive) : kodeUnit !== 'HCU',
    statusBed: 'READY',
    activeEpisodeId: '',
    catatanBed: String(b.catatanBed || '').trim(),
  };
  ipi.beds.push(bed);
  saveState(state);
  pushAudit(user, 'INSERT', 'ipi_beds', bed.idBed, 'ICU', `Menambah bed ${bed.noBed} (${bed.kodeUnit})`, null, bed as unknown as Record<string, unknown>);
  broadcastEvent('ipi:updated', { action: 'bed_created', id: bed.idBed }, 'ICU');
  res.status(201).json({ ...buildIpiBootstrapResponse(), message: `Bed ${bed.noBed} berhasil ditambahkan.` });
});

app.delete('/api/ipi/beds/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIpiMaster(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin menghapus Master Bed.' });
    return;
  }
  const ipi = ensureIpiState();
  const idx = ipi.beds.findIndex((x) => x.idBed === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Bed tidak ditemukan.' });
    return;
  }
  if (ipi.beds[idx].statusBed === 'OCCUPIED') {
    res.status(409).json({ error: 'Bed sedang ditempati pasien aktif, tidak dapat dihapus.' });
    return;
  }
  const [removed] = ipi.beds.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'ipi_beds', removed.idBed, 'ICU', `Menghapus bed ${removed.noBed}`, removed as unknown as Record<string, unknown>, null);
  broadcastEvent('ipi:updated', { action: 'bed_deleted', id: removed.idBed }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), message: `Bed ${removed.noBed} berhasil dihapus.` });
});

// Sensus Shift (3x Shift + Rasio Perawat)
app.post('/api/ipi/census', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessIpiModule(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mencatat Sensus Shift.' });
    return;
  }
  const ipi = ensureIpiState();
  const b = (req.body || {}) as Record<string, unknown>;
  const tanggal = normalizeIsoDate(String(b.tanggal || getTodayWibIso()));
  const kodeUnit = String(b.kodeUnit || 'ICU').toUpperCase() as IpiUnitCode;
  const sif = String(b.sif || detectActiveShift()) as ShiftCode;
  const idSensus = `SNS-${tanggal.replace(/-/g, '')}-${kodeUnit}-${sif.replace(/\s+/g, '')}`;

  const pasienAwal = Math.max(0, Number(b.pasienAwal || 0));
  const pasienMasuk = Math.max(0, Number(b.pasienMasuk || 0));
  const pindahMasuk = Math.max(0, Number(b.pindahMasuk || 0));
  const keluarHidupPindah = Math.max(0, Number(b.keluarHidupPindah || 0));
  const pulangAps = Math.max(0, Number(b.pulangAps || 0));
  const dirujuk = Math.max(0, Number(b.dirujuk || 0));
  const meninggalKurang48 = Math.max(0, Number(b.meninggalKurang48 || 0));
  const meninggalLebih48 = Math.max(0, Number(b.meninggalLebih48 || 0));
  const pasienSisaAkhir = Math.max(
    0,
    pasienAwal + pasienMasuk + pindahMasuk - keluarHidupPindah - pulangAps - dirujuk - meninggalKurang48 - meninggalLebih48
  );
  const jmlPasienVentilator = Math.max(0, Number(b.jmlPasienVentilator || 0));
  const jmlPerawatJaga = Math.max(1, Number(b.jmlPerawatJaga || 1));
  const minPerawat = calcIpiKebutuhanPerawat(kodeUnit, pasienSisaAkhir, jmlPasienVentilator);
  const statusRasioPerawat = jmlPerawatJaga >= minPerawat ? 'Sesuai' : `Kurang (Min ${minPerawat})`;

  const rec: IpiShiftCensus = {
    idSensus,
    tanggal,
    periodeBulan: tanggal.slice(5, 7),
    periodeTriwulan: toIpiQuarter(tanggal.slice(5, 7)),
    tahun: Number(tanggal.slice(0, 4)),
    kodeUnit,
    namaUnit: IPI_UNIT_LABELS[kodeUnit] || kodeUnit,
    sif,
    petugasPj: String(b.petugasPj || user.namaLengkap).trim(),
    pasienAwal,
    pasienMasuk,
    pindahMasuk,
    keluarHidupPindah,
    pulangAps,
    dirujuk,
    meninggalKurang48,
    meninggalLebih48,
    pasienSisaAkhir,
    jmlPasienVentilator,
    jmlPerawatJaga,
    statusRasioPerawat,
    statusKonfirmasi: String(b.statusKonfirmasi || (pasienSisaAkhir > 0 ? 'Ada Pasien/Mutasi' : 'Nihil Pasien/Mutasi')),
    catatanOperan: String(b.catatanOperan || '').trim(),
    timestampKonfirmasi: new Date().toISOString(),
  };

  const idx = ipi.census.findIndex((c) => c.idSensus === idSensus);
  if (idx >= 0) ipi.census[idx] = rec;
  else ipi.census.unshift(rec);
  saveState(state);
  pushAudit(user, 'INSERT', 'ipi_shift_census', idSensus, 'ICU', `Sensus ${kodeUnit} ${sif} (${tanggal}) · Rasio: ${statusRasioPerawat}`, null, rec as unknown as Record<string, unknown>);
  broadcastEvent('ipi:updated', { action: 'census_saved', id: idSensus }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), censusItem: rec, message: `Sensus ${kodeUnit} ${sif} tersimpan. Rasio perawat: ${statusRasioPerawat}.` });
});

// 6 SKP Daily Logs
app.post('/api/ipi/skp', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessIpiModule(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mencatat observasi 6 SKP.' });
    return;
  }
  const ipi = ensureIpiState();
  const b = (req.body || {}) as Record<string, unknown>;
  const tanggal = normalizeIsoDate(String(b.tanggal || getTodayWibIso()));
  const kodeUnit = String(b.kodeUnit || 'ICU').toUpperCase() as IpiUnitCode;
  const sif = String(b.sif || detectActiveShift()) as ShiftCode;
  const idLog = String(b.idLog || `SKP-${tanggal.replace(/-/g, '')}-${kodeUnit}-${sif.replace(/\s+/g, '')}`);

  const rec: IpiSkpLog = {
    idLog,
    tanggal,
    periodeBulan: tanggal.slice(5, 7),
    periodeTriwulan: toIpiQuarter(tanggal.slice(5, 7)),
    tahun: Number(tanggal.slice(0, 4)),
    kodeUnit,
    sif,
    skp1Num: Math.max(0, Number(b.skp1Num || 0)),
    skp1Den: Math.max(0, Number(b.skp1Den || 0)),
    skp2Num: Math.max(0, Number(b.skp2Num || 0)),
    skp2Den: Math.max(0, Number(b.skp2Den || 0)),
    skp3Num: Math.max(0, Number(b.skp3Num || 0)),
    skp3Den: Math.max(0, Number(b.skp3Den || 0)),
    skp4Num: Math.max(0, Number(b.skp4Num || 0)),
    skp4Den: Math.max(0, Number(b.skp4Den || 0)),
    skp5Num: Math.max(0, Number(b.skp5Num || 0)),
    skp5Den: Math.max(0, Number(b.skp5Den || 0)),
    skp6Num: Math.max(0, Number(b.skp6Num || 0)),
    skp6Den: Math.max(0, Number(b.skp6Den || 0)),
    petugasInput: user.namaLengkap,
  };
  const idx = ipi.skpLogs.findIndex((x) => x.idLog === idLog);
  if (idx >= 0) ipi.skpLogs[idx] = rec;
  else ipi.skpLogs.unshift(rec);
  saveState(state);
  pushAudit(user, 'INSERT', 'ipi_skp_logs', idLog, 'ICU', `Observasi 6 SKP ${kodeUnit} ${sif} (${tanggal})`, null, rec as unknown as Record<string, unknown>);
  broadcastEvent('ipi:updated', { action: 'skp_saved', id: idLog }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), message: `Observasi 6 SKP ${kodeUnit} berhasil disimpan.` });
});

app.delete('/api/ipi/skp/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessIpiModule(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin menghapus log 6 SKP.' });
    return;
  }
  const ipi = ensureIpiState();
  const idx = ipi.skpLogs.findIndex((x) => x.idLog === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Log SKP tidak ditemukan.' });
    return;
  }
  const [removed] = ipi.skpLogs.splice(idx, 1);
  saveState(state);
  broadcastEvent('ipi:updated', { action: 'skp_deleted', id: removed.idLog }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), message: 'Log observasi 6 SKP berhasil dihapus.' });
});

// SDM Unit, Kendala Alkes/Sarpras & Riwayat Laporan
app.post('/api/ipi/logs', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessIpiModule(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mencatat log SDM/Kendala.' });
    return;
  }
  const ipi = ensureIpiState();
  const b = (req.body || {}) as Record<string, unknown>;
  const idRecord = String(b.idRecord || `REC-${Date.now().toString(36).toUpperCase()}`);
  const rec: IpiLogRecord = {
    idRecord,
    timestamp: new Date().toISOString(),
    tipeRecord:
      b.tipeRecord === 'SDM_UNIT' || b.tipeRecord === 'LAPORAN' ? b.tipeRecord : 'KENDALA_RTL',
    periodeBulan: String(b.periodeBulan || getTodayWibIso().slice(5, 7)).padStart(2, '0'),
    tahun: Number(b.tahun || getTodayWibIso().slice(0, 4)),
    kodeUnit: (String(b.kodeUnit || 'ALL').toUpperCase() as IpiUnitCode | 'ALL'),
    pembuat: String(b.pembuat || user.namaLengkap).trim(),
    judulAtauKategori: String(b.judulAtauKategori || '').trim(),
    detailDeskripsi: String(b.detailDeskripsi || '').trim(),
    tindakLanjutAtauFormat: String(b.tindakLanjutAtauFormat || '').trim(),
    statusTindakLanjut: String(b.statusTindakLanjut || 'Dalam Proses').trim(),
  };
  if (!rec.judulAtauKategori) {
    res.status(400).json({ error: 'Judul / Kategori wajib diisi.' });
    return;
  }
  const idx = ipi.logs.findIndex((x) => x.idRecord === idRecord);
  if (idx >= 0) ipi.logs[idx] = rec;
  else ipi.logs.unshift(rec);
  saveState(state);
  pushAudit(user, 'INSERT', 'ipi_logs', idRecord, 'ICU', `Simpan ${rec.tipeRecord}: ${rec.judulAtauKategori}`, null, rec as unknown as Record<string, unknown>);
  broadcastEvent('ipi:updated', { action: 'log_saved', id: idRecord }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), message: `Catatan ${rec.tipeRecord === 'SDM_UNIT' ? 'SDM Unit' : rec.tipeRecord === 'LAPORAN' ? 'Riwayat Laporan' : 'Kendala & RTL'} tersimpan.` });
});

app.delete('/api/ipi/logs/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canAccessIpiModule(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin menghapus catatan.' });
    return;
  }
  const ipi = ensureIpiState();
  const idx = ipi.logs.findIndex((x) => x.idRecord === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Catatan tidak ditemukan.' });
    return;
  }
  const [removed] = ipi.logs.splice(idx, 1);
  saveState(state);
  broadcastEvent('ipi:updated', { action: 'log_deleted', id: removed.idRecord }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), message: 'Catatan berhasil dihapus.' });
});

// Master Referensi CRUD (DPJP, Alat Kritis, Jaminan, Asal Masuk, Cara Keluar, ICD-10)
app.post('/api/ipi/references', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIpiMaster(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin mengelola Master Referensi IPI.' });
    return;
  }
  const ipi = ensureIpiState();
  const b = (req.body || {}) as Record<string, unknown>;
  const kategori = String(b.kategori || 'DPJP').toUpperCase() as IpiRefCategory;
  const kode = String(b.kode || '').trim().toUpperCase();
  const nilai = String(b.nilai || '').trim();
  if (!kode || !nilai) {
    res.status(400).json({ error: 'Kode dan Nilai wajib diisi.' });
    return;
  }
  const id = String(b.id || `REF-${kategori}-${Date.now().toString(36).toUpperCase()}`);
  const item: IpiRefItem = {
    id,
    kategori,
    kode,
    nilai,
    subInfo: String(b.subInfo || '').trim(),
  };
  const idx = ipi.references.findIndex((r) => r.id === id);
  if (idx >= 0) ipi.references[idx] = item;
  else ipi.references.push(item);
  saveState(state);
  pushAudit(user, 'UPDATE', 'ipi_references', id, 'ICU', `Simpan Master ${kategori}: ${kode} - ${nilai}`, null, item as unknown as Record<string, unknown>);
  broadcastEvent('ipi:updated', { action: 'ref_saved', id }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), message: `Referensi ${kategori} berhasil disimpan.` });
});

app.delete('/api/ipi/references/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIpiMaster(user)) {
    res.status(403).json({ error: 'Tidak memiliki izin menghapus Master Referensi IPI.' });
    return;
  }
  const ipi = ensureIpiState();
  const idx = ipi.references.findIndex((r) => r.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Item referensi tidak ditemukan.' });
    return;
  }
  const [removed] = ipi.references.splice(idx, 1);
  saveState(state);
  broadcastEvent('ipi:updated', { action: 'ref_deleted', id: removed.id }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), message: `Referensi ${removed.kode} berhasil dihapus.` });
});

app.post('/api/ipi/reset', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIpiMaster(user)) {
    res.status(403).json({ error: 'Hanya Kepala Unit Intensif, Manajemen, atau Super Admin yang dapat mereset data simulasi.' });
    return;
  }
  state.ipi = createInitialIpiSeed();
  saveState(state);
  pushAudit(user, 'UPDATE', 'ipi_episodes', 'RESET', 'ICU', 'Mereset data demo modul Intensif & Perinatologi ke kondisi awal', null, null);
  broadcastEvent('ipi:updated', { action: 'reset' }, 'ICU');
  res.json({ ...buildIpiBootstrapResponse(), message: 'Data simulasi Intensif & Perinatologi berhasil direset.' });
});

// ===================== MUTU PMKP (Pedoman PMKP 2025) =====================
const PMKP_MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
const PMKP_MONTH_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function isValidYearMonth(input: unknown): input is string {
  return typeof input === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(input);
}

function formatMonthLabelIndo(ym: string): string {
  const [yStr, mStr] = ym.split('-');
  const mIdx = Number(mStr) - 1;
  return `${PMKP_MONTH_FULL[mIdx] || mStr} ${yStr}`;
}

function shiftYearMonth(ym: string, deltaMonths: number): string {
  const [yStr, mStr] = ym.split('-');
  const total = Number(yStr) * 12 + (Number(mStr) - 1) + deltaMonths;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

function ensurePmkpState(): PmkpStateBundle {
  if (!state.pmkp) {
    state.pmkp = createInitialPmkpSeed();
    saveState(state);
  }
  return state.pmkp;
}

const PMKP_CHECK_TO_INDICATORS: Record<string, string[]> = {
  rj_wait_le_60: ['INM-05', 'IMPRS-09', 'IMU-RJ-01'],
  rj_open_08: ['IMU-RJ-02'],
  ri_visite_06_14: ['INM-07'],
  ri_asesmen_24h: ['IMU-RI-01'],
  ri_cp_patuh: ['INM-10'],
  ri_jatuh_3upaya: ['INM-11', 'IMPRS-06'],
  igd_respon_le_5: ['IMU-IGD-01'],
  icu_fall_severe: ['IMU-ICU-01'],
  icu_readmit_72h: ['IMU-ICU-02'],
  picu_readmit_48h: ['IMU-PICU-01'],
  picu_transfer_stabil: ['IMU-PICU-02'],
  nicu_bblr_hidup: ['IMU-NICU-01'],
  nicu_asfiksia_hidup: ['IMU-NICU-02'],
  perina_imd_1h: ['IMU-PERINA-01'],
  perina_pmk: ['IMU-PERINA-02'],
  perina_edukasi_asi: ['IMU-PERINA-03'],
  ibs_ssc_lengkap: ['IMPRS-04', 'IMU-IBS-01'],
  ibs_zero_foreign: ['IMU-IBS-02'],
  ibs_tunda_gt_1j: ['INM-06'],
  vk_sc_cito_30m: ['INM-04', 'IMPRS-07', 'IMU-VK-01'],
  vk_peb_protap: ['IMU-VK-02'],
  giz_tepat_waktu: ['IMU-GIZ-01'],
  giz_tepat_diet: ['IMU-GIZ-02'],
  giz_sisa_gt_20: ['IMU-GIZ-03'],
  far_fornas: ['INM-09'],
  far_double_check: ['IMPRS-03', 'IMU-FAR-01'],
  far_zero_error: ['IMU-FAR-02'],
  rad_thorax_24h: ['IMU-RAD-01'],
  rad_reject_foto: ['IMU-RAD-02'],
  lab_kritis_30m: ['INM-08', 'IMPRS-02', 'IMU-LAB-01'],
  lab_tat_tepat: ['IMU-LAB-02'],
  lab_zero_nsi: ['IMU-LAB-03'],
  rm_resume_24h: ['IMU-RM-01'],
  rm_coding_24h: ['IMU-RM-02'],
  cssd_alkes_jadwal: ['IMU-CSSD-01'],
  pjz_dekontaminasi: ['IMU-PJZ-01'],
};

const AUDIT_OPERATIONAL_UNITS = new Set<string>([
  'RAD',
  'LAB',
  'FAR',
  'GIZ',
  'REH',
  'BDR',
  'RM',
  'CSSD',
  'PJZ',
  'IGD',
  'RJ',
  'RI',
  'ICU',
  'IBS',
  'VK',
]);

function toAuditUnitCode(code: string): UnitCode | 'ALL' {
  return AUDIT_OPERATIONAL_UNITS.has(code) ? (code as UnitCode) : 'ALL';
}

function computePmkpAutoMetricsForMonth(month: string): Map<string, PmkpAutoMetric> {
  const acc = new Map<string, { num: number; den: number; sources: Set<string> }>();
  const add = (id: string, numInc: number, denInc: number, src: string) => {
    const cur = acc.get(id) || { num: 0, den: 0, sources: new Set<string>() };
    cur.num += numInc;
    cur.den += denInc;
    cur.sources.add(src);
    acc.set(id, cur);
  };

  // 1. Operational ServiceRecords + pmkpChecks
  const monthRecords = state.records.filter((r) => {
    const d = String(r.tanggalMasuk || '');
    return d.startsWith(month);
  });

  for (const r of monthRecords) {
    if (r.pmkpChecks && typeof r.pmkpChecks === 'object') {
      for (const [checkKey, val] of Object.entries(r.pmkpChecks)) {
        if (typeof val !== 'boolean') continue;
        const targets = PMKP_CHECK_TO_INDICATORS[checkKey];
        if (!targets) continue;
        for (const indId of targets) {
          add(indId, val ? 1 : 0, 1, `Ceklis transaksi ${r.unitCode}`);
        }
      }
    }

    // Live fallback signals from RAD & LAB operational records when check not explicitly ticked
    if (r.unitCode === 'RAD') {
      const isThorax = Boolean(r.isThorax) || String(r.jenisPemeriksaan || '').toLowerCase().includes('thorax');
      if (isThorax && !(r.pmkpChecks && 'rad_thorax_24h' in r.pmkpChecks)) {
        const within24h = Number(r.durasiMenit || 0) <= 1440;
        add('IMU-RAD-01', within24h ? 1 : 0, 1, 'Transaksi Radiologi (Thorax)');
      }
      if (!(r.pmkpChecks && 'rad_reject_foto' in r.pmkpChecks)) {
        const isReject = r.statusFilm === 'Reject';
        add('IMU-RAD-02', isReject ? 1 : 0, 1, 'Transaksi Radiologi (Reject)');
      }
    } else if (r.unitCode === 'LAB') {
      if (!(r.pmkpChecks && 'lab_tat_tepat' in r.pmkpChecks)) {
        const onTime = Number(r.durasiMenit || 0) <= 120;
        add('IMU-LAB-02', onTime ? 1 : 0, 1, 'Transaksi Laboratorium (TAT)');
      }
    }
  }

  // 2. Defensive aggregation from IGD patients
  if (state.igd?.patients?.length) {
    for (const p of state.igd.patients) {
      const arr = p.timestamps?.arrivalAt || '';
      const doc = p.timestamps?.doctorSeenAt || '';
      if (!arr.startsWith(month)) continue;
      const arrMs = Date.parse(arr);
      const docMs = Date.parse(doc);
      if (Number.isFinite(arrMs) && Number.isFinite(docMs) && docMs >= arrMs) {
        const mins = (docMs - arrMs) / 60000;
        add('IMU-IGD-01', mins <= 5 ? 1 : 0, 1, 'Modul IGD (Respon Time)');
      }
    }
  }

  // 3. Defensive aggregation from IPI SKP logs
  if (state.ipi?.skpLogs?.length) {
    for (const log of state.ipi.skpLogs) {
      if (!String(log.tanggal || '').startsWith(month)) continue;
      if (log.skp1Den > 0) {
        add('INM-03', Number(log.skp1Num || 0), Number(log.skp1Den || 0), 'Log SKP Intensif');
        add('IMPRS-01', Number(log.skp1Num || 0), Number(log.skp1Den || 0), 'Log SKP Intensif');
      }
      if (log.skp5Den > 0) {
        add('INM-01', Number(log.skp5Num || 0), Number(log.skp5Den || 0), 'Log SKP Intensif');
        add('IMPRS-05', Number(log.skp5Num || 0), Number(log.skp5Den || 0), 'Log SKP Intensif');
      }
    }
  }

  // 4. Defensive aggregation from Rekam Medis coding completion
  const rmInap = state.rm?.inap?.filter((c) => c.periodYm === month) || [];
  const rmJalan = state.rm?.jalan?.filter((c) => c.periodYm === month) || [];
  for (const c of [...rmInap, ...rmJalan]) {
    add('IMU-RM-02', c.statusKoding === 'Sudah' ? 1 : 0, 1, 'Modul Rekam Medis (Coding)');
  }

  // 5. Auto-sync live Rawat Jalan (WTRJ <=60 mnt, Jam Buka Poli, Survey INM Identifikasi Pasien)
  if (state.rajal) {
    const [yStr, mStr] = month.split('-');
    const sync = computeRajalPmkpSyncMetrics(state.rajal, Number(yStr), Number(mStr));
    if (sync.wtrj.hasData) {
      add('INM-05', sync.wtrj.numerator, sync.wtrj.denominator, 'Modul Rawat Jalan (WTRJ ≤60 mnt)');
      add('IMPRS-09', sync.wtrj.numerator, sync.wtrj.denominator, 'Modul Rawat Jalan (WTRJ ≤60 mnt)');
      add('IMU-RJ-01', sync.wtrj.numerator, sync.wtrj.denominator, 'Modul Rawat Jalan (WTRJ ≤60 mnt)');
    }
    if (sync.jamBuka.hasData) {
      add('IMU-RJ-02', sync.jamBuka.numerator, sync.jamBuka.denominator, 'Modul Rawat Jalan (Jam Buka Poli)');
    }
    if (sync.identifikasi.hasData) {
      add('INM-03', sync.identifikasi.numerator, sync.identifikasi.denominator, 'Survey INM Identifikasi Rajal');
      add('IMPRS-01', sync.identifikasi.numerator, sync.identifikasi.denominator, 'Survey INM Identifikasi Rajal');
    }
  }

  // 6. Auto-sync live IBS (INM-06 Tunda >1j, IMPRS-04/IMU-IBS-01 WHO SSC, IMU-IBS-02 Zero Foreign Body)
  if (state.ibs) {
    const [yStr, mStr] = month.split('-');
    const ibsSync = computeIbsPmkpSyncMetrics(state.ibs, Number(yStr), Number(mStr));
    if (ibsSync.inm06Den > 0) {
      add('INM-06', ibsSync.inm06Num, ibsSync.inm06Den, 'Modul IBS (Penundaan Elektif >1 Jam)');
    }
    if (ibsSync.sscDen > 0) {
      add('IMPRS-04', ibsSync.sscNum, ibsSync.sscDen, 'Modul IBS (WHO SSC Lengkap)');
      add('IMU-IBS-01', ibsSync.sscNum, ibsSync.sscDen, 'Modul IBS (WHO SSC Lengkap)');
    }
    if (ibsSync.zeroForeignDen > 0) {
      add('IMU-IBS-02', ibsSync.zeroForeignNum, ibsSync.zeroForeignDen, 'Modul IBS (Bebas Benda Asing)');
    }
  }

  // 6b. Auto-sync live PONEK & VK (INM-04, IMPRS-07, IMU-VK-01 SC Cito <=30m; IMU-VK-02 PEB/Eklamsia SPO)
  if (state.ponek) {
    const [yStr, mStr] = month.split('-');
    const pSync = computePonekPmkpSyncMetrics(state.ponek, Number(yStr), Number(mStr));
    if (pSync.scCito.hasData) {
      add('INM-04', pSync.scCito.numerator, pSync.scCito.denominator, 'Modul PONEK & VK (SC Cito ≤30 mnt)');
      add('IMPRS-07', pSync.scCito.numerator, pSync.scCito.denominator, 'Modul PONEK & VK (SC Cito ≤30 mnt)');
      add('IMU-VK-01', pSync.scCito.numerator, pSync.scCito.denominator, 'Modul PONEK & VK (SC Cito ≤30 mnt)');
    }
    if (pSync.pebSpo.hasData) {
      add('IMU-VK-02', pSync.pebSpo.numerator, pSync.pebSpo.denominator, 'Modul PONEK & VK (PEB/Eklamsia SPO)');
    }
  }

  // 7. Auto-sync live Laboratorium (INM-08/IMPRS-02/IMU-LAB-01 TBAK <=30m, IMU-LAB-02 TAT, IMU-LAB-03 Zero NSI)
  if (state.lab) {
    const [yStr, mStr] = month.split('-');
    const labSync = computeLabPmkpSyncMetrics(state.lab, Number(yStr), Number(mStr));
    if (labSync.kritisDen > 0) {
      add('INM-08', labSync.kritisNum, labSync.kritisDen, 'Modul Lab (Nilai Kritis ≤30 mnt TBAK)');
      add('IMPRS-02', labSync.kritisNum, labSync.kritisDen, 'Modul Lab (Nilai Kritis ≤30 mnt TBAK)');
      add('IMU-LAB-01', labSync.kritisNum, labSync.kritisDen, 'Modul Lab (Nilai Kritis ≤30 mnt TBAK)');
    }
    if (labSync.tatDen > 0) {
      add('IMU-LAB-02', labSync.tatNum, labSync.tatDen, 'Modul Lab (Ketepatan TAT SPM)');
    }
    if (labSync.zeroNsiDen > 0) {
      add('IMU-LAB-03', labSync.zeroNsiNum, labSync.zeroNsiDen, 'Modul Lab (Zero Insiden NSI)');
    }
  }

  const out = new Map<string, PmkpAutoMetric>();
  for (const def of PMKP_INDICATORS) {
    const bucket = acc.get(def.id);
    if (bucket && bucket.den > 0) {
      out.set(def.id, {
        numerator: bucket.num,
        denominator: bucket.den,
        indexScore: null,
        sourceDetail: `Agregasi otomatis (${Array.from(bucket.sources).join(', ')}): ${bucket.num}/${bucket.den}`,
        hasLiveSignal: true,
      });
    } else {
      out.set(def.id, {
        numerator: 0,
        denominator: 0,
        indexScore: null,
        sourceDetail:
          def.dataMode === 'AUTO_HYBRID'
            ? 'Belum ada transaksi tercatat bulan ini — dapat diinput manual atau konfirmasi nihil (0/TDD).'
            : 'Indikator input manual bulanan/semesteran.',
        hasLiveSignal: false,
      });
    }
  }
  return out;
}

function resolveIndicatorSnapshot(
  def: (typeof PMKP_INDICATORS)[number],
  month: string,
  pmkp: PmkpStateBundle,
  autoMap: Map<string, PmkpAutoMetric>
) {
  const autoMetric = autoMap.get(def.id) || {
    numerator: 0,
    denominator: 0,
    indexScore: null,
    sourceDetail: '',
    hasLiveSignal: false,
  };
  const entry = pmkp.entries[`${month}__${def.id}`] || null;
  const forceManual = def.dataMode === 'MANUAL' || Boolean(entry?.useManualOverride);

  let effectiveSource: 'AUTO' | 'MANUAL' | 'NONE' = 'NONE';
  let numerator: number | null = null;
  let denominator: number | null = null;
  let achievedValue: number | null = null;
  let isZeroConfirmed = false;

  if (forceManual && entry) {
    effectiveSource = 'MANUAL';
    isZeroConfirmed = Boolean(entry.isZeroConfirmed);
    if (isZeroConfirmed) {
      numerator = 0;
      denominator = 0;
      achievedValue = null;
    } else if (def.unitMeasure === 'INDEX') {
      achievedValue =
        entry.indexScore !== null && entry.indexScore !== undefined && Number.isFinite(entry.indexScore)
          ? Number(Number(entry.indexScore).toFixed(2))
          : null;
    } else {
      numerator = entry.numerator ?? null;
      denominator = entry.denominator ?? null;
      if (numerator !== null && denominator !== null && denominator > 0) {
        achievedValue = Number(((numerator / denominator) * 100).toFixed(2));
      }
    }
  } else if (def.dataMode === 'AUTO_HYBRID' && autoMetric.hasLiveSignal) {
    effectiveSource = 'AUTO';
    numerator = autoMetric.numerator;
    denominator = autoMetric.denominator;
    achievedValue = denominator > 0 ? Number(((numerator / denominator) * 100).toFixed(2)) : null;
  } else if (entry) {
    effectiveSource = 'MANUAL';
    isZeroConfirmed = Boolean(entry.isZeroConfirmed);
    numerator = entry.numerator ?? null;
    denominator = entry.denominator ?? null;
    if (def.unitMeasure === 'INDEX') {
      achievedValue = entry.indexScore ?? null;
    } else if (!isZeroConfirmed && numerator !== null && denominator !== null && denominator > 0) {
      achievedValue = Number(((numerator / denominator) * 100).toFixed(2));
    }
  }

  const meetsTarget = evaluatePmkpTarget(achievedValue, def.targetValue, def.targetOperator);
  const validationStatus: PmkpValidationStatus = entry?.validationStatus || 'BELUM_INPUT';
  const pdsaDecision: PmkpPdsaDecision = entry?.pdsa?.decision || 'BELUM';

  return {
    autoMetric,
    entry,
    effectiveSource,
    numerator,
    denominator,
    achievedValue,
    isZeroConfirmed,
    meetsTarget,
    validationStatus,
    pdsaDecision,
  };
}

function buildPmkpSummaryPayload(month: string) {
  const pmkp = ensurePmkpState();
  const autoCache = new Map<string, Map<string, PmkpAutoMetric>>();
  const getAuto = (ym: string) => {
    let cached = autoCache.get(ym);
    if (!cached) {
      cached = computePmkpAutoMetricsForMonth(ym);
      autoCache.set(ym, cached);
    }
    return cached;
  };

  const trendMonths = Array.from({ length: 12 }, (_, idx) => shiftYearMonth(month, idx - 11));
  const currentAuto = getAuto(month);

  const indicators: PmkpComputedIndicator[] = PMKP_INDICATORS.map((def) => {
    const snap = resolveIndicatorSnapshot(def, month, pmkp, currentAuto);
    const trend12Months = trendMonths.map((ym) => {
      const mSnap = ym === month ? snap : resolveIndicatorSnapshot(def, ym, pmkp, getAuto(ym));
      const mIdx = Number(ym.split('-')[1]) - 1;
      return {
        month: ym,
        label: PMKP_MONTH_SHORT[mIdx] || ym,
        value: mSnap.achievedValue,
        meetsTarget: mSnap.meetsTarget,
        validationStatus: mSnap.validationStatus,
      };
    });

    return {
      def,
      month,
      ...snap,
      trend12Months,
    };
  });

  const evaluatedCount = indicators.filter((i) => i.meetsTarget !== null).length;
  const metCount = indicators.filter((i) => i.meetsTarget === true).length;
  const belowTargetCount = indicators.filter((i) => i.meetsTarget === false).length;
  const validatedCount = indicators.filter(
    (i) => i.validationStatus === 'VALID' || i.validationStatus === 'VALID_DENGAN_CATATAN'
  ).length;
  const pendingValidationCount = indicators.filter(
    (i) => i.validationStatus === 'MENUNGGU_KARU' || i.validationStatus === 'MENUNGGU_PMKP'
  ).length;
  const pdsaCount = indicators.filter((i) => i.pdsaDecision !== 'BELUM').length;

  const ikpReports = [...pmkp.ikpReports].sort((a, b) =>
    `${b.incidentDate} ${b.incidentTime}`.localeCompare(`${a.incidentDate} ${a.incidentTime}`)
  );
  const ikpHighExtremeCount = ikpReports.filter(
    (r) => (r.riskBand === 'KUNING' || r.riskBand === 'MERAH') && r.investigationStatus !== 'SELESAI'
  ).length;

  const cultureResponses = [...pmkp.cultureSurveys].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const cultureAnalytics = computeAhrqAnalytics(cultureResponses);

  // Day of month check for Mutu Fasyankes Kemenkes deadline (before day 10)
  const wibNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const currentDayOfMonth = wibNow.getUTCDate();
  const mutuFasyankesDueSoon = currentDayOfMonth < PMKP_GOVERNANCE.kemenkesDeadlineDay;

  return {
    month,
    monthLabel: formatMonthLabelIndo(month),
    currentDayOfMonth,
    mutuFasyankesDueSoon,
    governance: PMKP_GOVERNANCE,
    indicators,
    kpi: {
      totalIndicators: indicators.length,
      evaluatedCount,
      metCount,
      belowTargetCount,
      validatedCount,
      pendingValidationCount,
      pdsaCount,
      ikpCount: ikpReports.length,
      ikpHighExtremeCount,
      cultureRespondents: cultureResponses.length,
      culturePositiveRate: cultureAnalytics.overallPositiveRate,
    },
    ikpReports,
    cultureResponses,
    cultureAnalytics,
  };
}

function maskPatientName(name: string): string {
  const clean = name.trim();
  if (!clean) return 'Anonim';
  if (/^(Tn|Ny|An|By|Sdr|Sdri)\.\s*[A-Z]\./i.test(clean)) return clean;
  const parts = clean.split(/\s+/).filter(Boolean);
  const initials = parts
    .slice(0, 3)
    .map((p) => `${p[0].toUpperCase()}.`)
    .join('');
  return `Pasien ${initials}`;
}

function maskMrNumber(mr: string): string {
  const clean = mr.trim();
  if (!clean) return 'RM-****';
  if (clean.includes('****')) return clean;
  const tail = clean.slice(-2);
  return `RM-****${tail}`;
}

app.get('/api/pmkp/summary', requireAuth, (req: AuthedRequest, res) => {
  const qMonth = req.query.month;
  const month = isValidYearMonth(qMonth) ? qMonth : '2026-12';
  res.json(buildPmkpSummaryPayload(month));
});

app.put('/api/pmkp/entries/:indicatorId', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const indicatorId = String(req.params.indicatorId || '');
  const def = PMKP_INDICATOR_MAP.get(indicatorId);
  if (!def) {
    res.status(404).json({ error: 'Indikator PMKP tidak ditemukan.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const month = isValidYearMonth(body.month) ? body.month : '2026-12';
  const pmkp = ensurePmkpState();
  const key = `${month}__${indicatorId}`;
  const nowIso = new Date().toISOString();

  if (body.resetToAuto === true) {
    const existing = pmkp.entries[key];
    if (existing) {
      delete pmkp.entries[key];
      saveState(state);
      pushAudit(user, 'UPDATE', 'pmkp_entries', key, toAuditUnitCode(def.unitCode), `Reset indikator ${def.code} (${month}) ke otomatis`, existing as unknown as Record<string, unknown>, null);
      broadcastEvent('pmkp:updated', { action: 'entry_reset', indicatorId, month }, 'ALL');
    }
    res.json({ ok: true, month, indicatorId });
    return;
  }

  const isZeroConfirmed = Boolean(body.isZeroConfirmed);
  const useManualOverride = def.dataMode === 'MANUAL' ? true : Boolean(body.useManualOverride);
  const submitToKaru = Boolean(body.submitToKaru);

  let numerator: number | null = null;
  let denominator: number | null = null;
  let indexScore: number | null = null;

  if (isZeroConfirmed) {
    numerator = 0;
    denominator = 0;
    indexScore = null;
  } else if (def.unitMeasure === 'INDEX') {
    if (body.indexScore !== null && body.indexScore !== undefined && body.indexScore !== '') {
      const val = Number(body.indexScore);
      if (!Number.isFinite(val) || val < 0 || val > 100) {
        res.status(400).json({ error: 'Skor indeks harus berupa angka antara 0 hingga 100.' });
        return;
      }
      indexScore = Number(val.toFixed(2));
    }
  } else {
    if (body.numerator !== null && body.numerator !== undefined && body.numerator !== '') {
      const n = Number(body.numerator);
      if (!Number.isFinite(n) || n < 0) {
        res.status(400).json({ error: 'Numerator harus angka >= 0.' });
        return;
      }
      numerator = Math.round(n);
    }
    if (body.denominator !== null && body.denominator !== undefined && body.denominator !== '') {
      const d = Number(body.denominator);
      if (!Number.isFinite(d) || d < 0) {
        res.status(400).json({ error: 'Denominator harus angka >= 0.' });
        return;
      }
      denominator = Math.round(d);
    }
  }

  const existing = pmkp.entries[key];
  const nextStatus: PmkpValidationStatus = submitToKaru
    ? 'MENUNGGU_KARU'
    : existing?.validationStatus === 'TIDAK_VALID' || !existing
      ? 'DRAFT_UNIT'
      : existing.validationStatus;

  const entry: PmkpMonthlyEntry = {
    ...(existing || {}),
    id: key,
    indicatorId,
    month,
    useManualOverride,
    isZeroConfirmed,
    numerator,
    denominator,
    indexScore,
    evidenceNote: String(body.evidenceNote ?? existing?.evidenceNote ?? '').slice(0, 1000),
    validationStatus: nextStatus,
    ...(submitToKaru
      ? {
          picSubmittedAt: nowIso,
          picSubmittedBy: user.namaLengkap,
        }
      : {}),
    updatedAt: nowIso,
    updatedBy: user.namaLengkap,
  };

  pmkp.entries[key] = entry;
  saveState(state);
  pushAudit(
    user,
    existing ? 'UPDATE' : 'INSERT',
    'pmkp_entries',
    key,
    toAuditUnitCode(def.unitCode),
    `${submitToKaru ? 'Mengajukan' : 'Menyimpan'} capaian ${def.code} (${month})`,
    (existing || null) as unknown as Record<string, unknown> | null,
    entry as unknown as Record<string, unknown>
  );
  broadcastEvent('pmkp:updated', { action: 'entry_saved', indicatorId, month }, 'ALL');
  res.json({ entry });
});

app.post('/api/pmkp/entries/:indicatorId/verify-karu', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!['KEPALA_UNIT', 'KA_INSTALASI', 'MOD', 'MANAJEMEN', 'SUPER_ADMIN'].includes(user.role)) {
    res.status(403).json({ error: 'Hanya Kepala Unit, Ka. Instalasi, MOD, Manajemen, atau Super Admin yang dapat memverifikasi Tahap 2.' });
    return;
  }

  const indicatorId = String(req.params.indicatorId || '');
  const def = PMKP_INDICATOR_MAP.get(indicatorId);
  if (!def) {
    res.status(404).json({ error: 'Indikator PMKP tidak ditemukan.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const month = isValidYearMonth(body.month) ? body.month : '2026-12';
  const approved = Boolean(body.approved);
  const karuNote = String(body.karuNote || '').slice(0, 500);
  const pmkp = ensurePmkpState();
  const key = `${month}__${indicatorId}`;
  const nowIso = new Date().toISOString();

  const existing = pmkp.entries[key];
  const autoSnap = !existing ? computePmkpAutoMetricsForMonth(month).get(indicatorId) : null;

  const entry: PmkpMonthlyEntry = {
    ...(existing || {
      id: key,
      indicatorId,
      month,
      useManualOverride: def.dataMode === 'MANUAL',
      isZeroConfirmed: false,
      numerator: autoSnap?.hasLiveSignal ? autoSnap.numerator : null,
      denominator: autoSnap?.hasLiveSignal ? autoSnap.denominator : null,
      indexScore: null,
      evidenceNote: autoSnap?.sourceDetail || '',
    }),
    validationStatus: approved ? 'MENUNGGU_PMKP' : 'DRAFT_UNIT',
    karuVerifiedAt: nowIso,
    karuVerifiedBy: user.namaLengkap,
    karuNote,
    updatedAt: nowIso,
    updatedBy: user.namaLengkap,
  };

  pmkp.entries[key] = entry;
  saveState(state);
  pushAudit(
    user,
    'UPDATE',
    'pmkp_entries',
    key,
    toAuditUnitCode(def.unitCode),
    `Verifikasi Karu ${def.code} (${month}): ${approved ? 'Disetujui -> PMKP' : 'Dikembalikan ke PIC'}`,
    (existing || null) as unknown as Record<string, unknown> | null,
    entry as unknown as Record<string, unknown>
  );
  broadcastEvent('pmkp:updated', { action: 'entry_verified_karu', indicatorId, month }, 'ALL');
  res.json({ entry });
});

app.post('/api/pmkp/entries/:indicatorId/validate-pmkp', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!['MANAJEMEN', 'SUPER_ADMIN'].includes(user.role)) {
    res.status(403).json({ error: 'Hanya Komite PMKP (Manajemen) atau Super Admin yang dapat melakukan validasi Tahap 3.' });
    return;
  }

  const indicatorId = String(req.params.indicatorId || '');
  const def = PMKP_INDICATOR_MAP.get(indicatorId);
  if (!def) {
    res.status(404).json({ error: 'Indikator PMKP tidak ditemukan.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const month = isValidYearMonth(body.month) ? body.month : '2026-12';
  const decision = String(body.decision || '');
  if (!['VALID', 'VALID_DENGAN_CATATAN', 'TIDAK_VALID'].includes(decision)) {
    res.status(400).json({ error: 'Keputusan validasi PMKP tidak valid.' });
    return;
  }

  const pmkpValidationNote = String(body.pmkpValidationNote || '').slice(0, 500);
  const pmkp = ensurePmkpState();
  const key = `${month}__${indicatorId}`;
  const nowIso = new Date().toISOString();

  const existing = pmkp.entries[key];
  const autoSnap = !existing ? computePmkpAutoMetricsForMonth(month).get(indicatorId) : null;

  const entry: PmkpMonthlyEntry = {
    ...(existing || {
      id: key,
      indicatorId,
      month,
      useManualOverride: def.dataMode === 'MANUAL',
      isZeroConfirmed: false,
      numerator: autoSnap?.hasLiveSignal ? autoSnap.numerator : null,
      denominator: autoSnap?.hasLiveSignal ? autoSnap.denominator : null,
      indexScore: null,
      evidenceNote: autoSnap?.sourceDetail || '',
    }),
    validationStatus: decision as PmkpValidationStatus,
    pmkpValidatedAt: nowIso,
    pmkpValidatedBy: user.namaLengkap,
    pmkpValidationNote,
    updatedAt: nowIso,
    updatedBy: user.namaLengkap,
  };

  pmkp.entries[key] = entry;
  saveState(state);
  pushAudit(
    user,
    'UPDATE',
    'pmkp_entries',
    key,
    toAuditUnitCode(def.unitCode),
    `Validasi PMKP ${def.code} (${month}): ${decision}`,
    (existing || null) as unknown as Record<string, unknown> | null,
    entry as unknown as Record<string, unknown>
  );
  broadcastEvent('pmkp:updated', { action: 'entry_validated_pmkp', indicatorId, month }, 'ALL');
  res.json({ entry });
});

app.put('/api/pmkp/entries/:indicatorId/pdsa', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const indicatorId = String(req.params.indicatorId || '');
  const def = PMKP_INDICATOR_MAP.get(indicatorId);
  if (!def) {
    res.status(404).json({ error: 'Indikator PMKP tidak ditemukan.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const month = isValidYearMonth(body.month) ? body.month : '2026-12';
  const decisionRaw = String(body.decision || 'BELUM');
  if (!['BELUM', 'ADOPSI', 'ADAPTASI', 'ABANDON'].includes(decisionRaw)) {
    res.status(400).json({ error: 'Keputusan Act PDSA tidak valid.' });
    return;
  }

  const baselineVal =
    body.baselineValue === null || body.baselineValue === undefined || body.baselineValue === ''
      ? null
      : Number(body.baselineValue);
  const postVal =
    body.postValue === null || body.postValue === undefined || body.postValue === ''
      ? null
      : Number(body.postValue);

  if (baselineVal !== null && !Number.isFinite(baselineVal)) {
    res.status(400).json({ error: 'Nilai baseline tidak valid.' });
    return;
  }
  if (postVal !== null && !Number.isFinite(postVal)) {
    res.status(400).json({ error: 'Nilai pasca-intervensi tidak valid.' });
    return;
  }

  const pmkp = ensurePmkpState();
  const key = `${month}__${indicatorId}`;
  const nowIso = new Date().toISOString();
  const existing = pmkp.entries[key];

  const entry: PmkpMonthlyEntry = {
    ...(existing || {
      id: key,
      indicatorId,
      month,
      useManualOverride: def.dataMode === 'MANUAL',
      isZeroConfirmed: false,
      numerator: null,
      denominator: null,
      indexScore: null,
      evidenceNote: '',
      validationStatus: 'BELUM_INPUT' as PmkpValidationStatus,
    }),
    pdsa: {
      plan: String(body.plan || '').slice(0, 1000),
      doAction: String(body.doAction || '').slice(0, 1000),
      baselineValue: baselineVal,
      postValue: postVal,
      studyAnalysis: String(body.studyAnalysis || '').slice(0, 1000),
      decision: decisionRaw as PmkpPdsaDecision,
      actNote: String(body.actNote || '').slice(0, 1000),
      updatedAt: nowIso,
      updatedBy: user.namaLengkap,
    },
    updatedAt: nowIso,
    updatedBy: user.namaLengkap,
  };

  pmkp.entries[key] = entry;
  saveState(state);
  pushAudit(
    user,
    'UPDATE',
    'pmkp_entries',
    key,
    toAuditUnitCode(def.unitCode),
    `Memperbarui evaluasi PDSA ${def.code} (${month}): ${decisionRaw}`,
    (existing || null) as unknown as Record<string, unknown> | null,
    entry as unknown as Record<string, unknown>
  );
  broadcastEvent('pmkp:updated', { action: 'pdsa_saved', indicatorId, month }, 'ALL');
  res.json({ entry });
});

app.post('/api/pmkp/ikp', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const body = (req.body || {}) as Record<string, unknown>;
  const incidentDate = String(body.incidentDate || '');
  const incidentTime = String(body.incidentTime || '08:00');
  const incidentTitle = String(body.incidentTitle || '').trim();
  const chronology = String(body.chronology || '').trim();
  const jenisRaw = String(body.jenisInsiden || 'KNC');

  if (!/^\d{4}-\d{2}-\d{2}$/.test(incidentDate)) {
    res.status(400).json({ error: 'Tanggal kejadian wajib berformat YYYY-MM-DD.' });
    return;
  }
  if (!incidentTitle || !chronology) {
    res.status(400).json({ error: 'Judul insiden dan kronologis singkat wajib diisi.' });
    return;
  }
  if (!['KPC', 'KNC', 'KTC', 'KTD', 'SENTINEL'].includes(jenisRaw)) {
    res.status(400).json({ error: 'Jenis insiden tidak valid.' });
    return;
  }

  const dampakScore = Math.round(Number(body.dampakScore));
  const probabilitasScore = Math.round(Number(body.probabilitasScore));
  if (!Number.isFinite(dampakScore) || dampakScore < 1 || dampakScore > 5) {
    res.status(400).json({ error: 'Skor dampak harus antara 1 dan 5.' });
    return;
  }
  if (!Number.isFinite(probabilitasScore) || probabilitasScore < 1 || probabilitasScore > 5) {
    res.status(400).json({ error: 'Skor probabilitas harus antara 1 dan 5.' });
    return;
  }

  const grading = computeIkpRiskGrading(dampakScore, probabilitasScore);
  const pmkp = ensurePmkpState();
  const nowIso = new Date().toISOString();
  const unitCode = String(body.unitCode || 'RI');
  const unitMeta = PMKP_UNIT_MAP.get(unitCode);
  const patientDeidentified = body.patientDeidentified !== false;
  const rawName = String(body.patientName || '').trim();
  const rawRm = String(body.medicalRecordNumber || '').trim();

  const seq = pmkp.ikpReports.length + 1;
  const ymPart = incidentDate.slice(0, 7).replace('-', '/');
  const id = `IKP-${Date.now()}`;

  const genderRaw = String(body.patientGender || 'Laki-laki');
  const patientGender = (['Laki-laki', 'Perempuan', 'Tidak Diketahui'].includes(genderRaw)
    ? genderRaw
    : 'Tidak Diketahui') as PmkpIkpReport['patientGender'];

  const payerRaw = String(body.payerType || 'BPJS');
  const payerType = (['Umum', 'BPJS', 'Asuransi Lain'].includes(payerRaw)
    ? payerRaw
    : 'BPJS') as PmkpIkpReport['payerType'];

  const targetRaw = String(body.affectedTarget || 'Pasien');
  const affectedTarget = (['Pasien', 'Keluarga', 'Karyawan', 'Pengunjung'].includes(targetRaw)
    ? targetRaw
    : 'Pasien') as PmkpIkpReport['affectedTarget'];

  const severityRaw = String(body.outcomeSeverity || 'Tidak ada cedera');
  const outcomeSeverity = ([
    'Tidak ada cedera',
    'Cedera Ringan',
    'Cedera Sedang',
    'Cedera Berat / Meninggal',
  ].includes(severityRaw)
    ? severityRaw
    : 'Tidak ada cedera') as PmkpIkpReport['outcomeSeverity'];

  const report: PmkpIkpReport = {
    id,
    reportNumber: `IKP/${ymPart}/${String(seq).padStart(3, '0')}`,
    incidentDate,
    incidentTime: /^\d{2}:\d{2}$/.test(incidentTime) ? incidentTime : '08:00',
    reportedAt: nowIso,
    patientDeidentified,
    patientName: patientDeidentified ? maskPatientName(rawName) : rawName || 'Anonim',
    medicalRecordNumber: patientDeidentified ? maskMrNumber(rawRm) : rawRm || '-',
    patientAge: String(body.patientAge || '').slice(0, 20),
    patientGender,
    payerType,
    unitCode,
    unitName: unitMeta?.name || String(body.unitName || unitCode),
    incidentTitle: incidentTitle.slice(0, 250),
    chronology: chronology.slice(0, 2000),
    jenisInsiden: jenisRaw as IkpJenis,
    firstReporterRole: String(body.firstReporterRole || 'Perawat').slice(0, 80),
    affectedTarget,
    outcomeSeverity,
    immediateAction: String(body.immediateAction || '').slice(0, 1000),
    actionProvider: String(body.actionProvider || '').slice(0, 120),
    dampakScore,
    probabilitasScore,
    riskBand: grading.band,
    slaDays: grading.slaDays,
    investigationType: grading.investigationType,
    investigationPic: grading.pic,
    investigationStatus: 'DILAPORKAN',
    rootCauseSummary: '',
    capaRecommendation: '',
    createdBy: user.namaLengkap,
    updatedAt: nowIso,
  };

  pmkp.ikpReports.unshift(report);
  saveState(state);
  pushAudit(user, 'INSERT', 'pmkp_ikp', id, toAuditUnitCode(unitCode), `Melaporkan IKP ${report.reportNumber} (Grade ${grading.band})`, null, report as unknown as Record<string, unknown>);
  broadcastEvent('pmkp:updated', { action: 'ikp_created', id }, 'ALL');
  res.status(201).json({ report });
});

app.put('/api/pmkp/ikp/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!['KEPALA_UNIT', 'KA_INSTALASI', 'MOD', 'MANAJEMEN', 'SUPER_ADMIN'].includes(user.role)) {
    res.status(403).json({ error: 'Hanya Kepala Unit, Ka. Instalasi, MOD, Manajemen, atau Super Admin yang dapat memperbarui investigasi IKP.' });
    return;
  }

  const id = String(req.params.id || '');
  const pmkp = ensurePmkpState();
  const idx = pmkp.ikpReports.findIndex((r) => r.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Laporan IKP tidak ditemukan.' });
    return;
  }

  const existing = pmkp.ikpReports[idx];
  const body = (req.body || {}) as Record<string, unknown>;
  const dampakScore = body.dampakScore !== undefined ? Math.round(Number(body.dampakScore)) : existing.dampakScore;
  const probabilitasScore =
    body.probabilitasScore !== undefined ? Math.round(Number(body.probabilitasScore)) : existing.probabilitasScore;

  if (!Number.isFinite(dampakScore) || dampakScore < 1 || dampakScore > 5 || !Number.isFinite(probabilitasScore) || probabilitasScore < 1 || probabilitasScore > 5) {
    res.status(400).json({ error: 'Skor dampak dan probabilitas harus antara 1 dan 5.' });
    return;
  }

  const statusRaw = body.investigationStatus !== undefined ? String(body.investigationStatus) : existing.investigationStatus;
  if (!['DILAPORKAN', 'INVESTIGASI_SEDERHANA', 'PROSES_RCA', 'SELESAI'].includes(statusRaw)) {
    res.status(400).json({ error: 'Status investigasi IKP tidak valid.' });
    return;
  }

  const grading = computeIkpRiskGrading(dampakScore, probabilitasScore);
  const nowIso = new Date().toISOString();
  const updated: PmkpIkpReport = {
    ...existing,
    dampakScore,
    probabilitasScore,
    riskBand: grading.band,
    slaDays: grading.slaDays,
    investigationType: grading.investigationType,
    investigationPic: grading.pic,
    investigationStatus: statusRaw as IkpInvestigationStatus,
    rootCauseSummary: body.rootCauseSummary !== undefined ? String(body.rootCauseSummary).slice(0, 2000) : existing.rootCauseSummary,
    capaRecommendation: body.capaRecommendation !== undefined ? String(body.capaRecommendation).slice(0, 2000) : existing.capaRecommendation,
    completedAt: statusRaw === 'SELESAI' ? existing.completedAt || nowIso : undefined,
    updatedAt: nowIso,
  };

  pmkp.ikpReports[idx] = updated;
  saveState(state);
  pushAudit(user, 'UPDATE', 'pmkp_ikp', id, toAuditUnitCode(existing.unitCode), `Memperbarui investigasi IKP ${existing.reportNumber} (${updated.investigationStatus}, Grade ${grading.band})`, existing as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
  broadcastEvent('pmkp:updated', { action: 'ikp_updated', id }, 'ALL');
  res.json({ report: updated });
});

app.delete('/api/pmkp/ikp/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!['MANAJEMEN', 'SUPER_ADMIN'].includes(user.role)) {
    res.status(403).json({ error: 'Hanya Manajemen atau Super Admin yang dapat menghapus laporan IKP.' });
    return;
  }

  const id = String(req.params.id || '');
  const pmkp = ensurePmkpState();
  const idx = pmkp.ikpReports.findIndex((r) => r.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Laporan IKP tidak ditemukan.' });
    return;
  }

  const [removed] = pmkp.ikpReports.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'pmkp_ikp', id, toAuditUnitCode(removed.unitCode), `Menghapus laporan IKP ${removed.reportNumber}`, removed as unknown as Record<string, unknown>, null);
  broadcastEvent('pmkp:updated', { action: 'ikp_deleted', id }, 'ALL');
  res.json({ ok: true });
});

app.post('/api/pmkp/culture', requireAuth, (req: AuthedRequest, res) => {
  // Strictly anonymous: NEVER store req.user identity on the survey response (Lampiran 2 hal. 195)
  const body = (req.body || {}) as Record<string, unknown>;
  const unitUtama = String(body.unitUtama || '').trim();
  const masaKerja = String(body.masaKerja || '').trim();
  const profesi = String(body.profesi || '').trim();
  const profesiLainnya = body.profesiLainnya ? String(body.profesiLainnya).trim().slice(0, 80) : undefined;
  const rawAnswers = body.answers;

  if (!unitUtama || !masaKerja || !profesi) {
    res.status(400).json({ error: 'Data demografi wajib (unit utama, masa kerja, dan profesi) harus lengkap.' });
    return;
  }
  if (!rawAnswers || typeof rawAnswers !== 'object' || Array.isArray(rawAnswers)) {
    res.status(400).json({ error: 'Jawaban kuesioner AHRQ tidak valid.' });
    return;
  }

  const cleanAnswers: Record<string, number> = {};
  for (const q of AHRQ_QUESTIONS) {
    const val = Number((rawAnswers as Record<string, unknown>)[q.id]);
    if (!Number.isInteger(val) || val < 1 || val > 5) {
      res.status(400).json({ error: `Pertanyaan ${q.id} wajib diisi dengan skor bulat 1 sampai 5.` });
      return;
    }
    cleanAnswers[q.id] = val;
  }

  const pmkp = ensurePmkpState();
  const periodYearRaw = Number(body.periodYear || 2026);
  const response: PmkpCultureSurveyResponse = {
    id: `AHRQ-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    submittedAt: new Date().toISOString(),
    periodYear: Number.isFinite(periodYearRaw) ? Math.round(periodYearRaw) : 2026,
    unitUtama: unitUtama.slice(0, 100),
    masaKerja: masaKerja.slice(0, 50),
    profesi: profesi.slice(0, 100),
    ...(profesi === 'Lainnya' && profesiLainnya ? { profesiLainnya } : {}),
    answers: cleanAnswers,
  };

  pmkp.cultureSurveys.unshift(response);
  saveState(state);
  broadcastEvent('pmkp:updated', { action: 'culture_submitted' }, 'ALL');
  res.status(201).json({ ok: true, id: response.id });
});

app.delete('/api/pmkp/culture/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!['MANAJEMEN', 'SUPER_ADMIN'].includes(user.role)) {
    res.status(403).json({ error: 'Hanya Manajemen atau Super Admin yang dapat menghapus respons survei AHRQ.' });
    return;
  }

  const id = String(req.params.id || '');
  const pmkp = ensurePmkpState();
  const idx = pmkp.cultureSurveys.findIndex((r) => r.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Respons survei tidak ditemukan.' });
    return;
  }

  pmkp.cultureSurveys.splice(idx, 1);
  saveState(state);
  broadcastEvent('pmkp:updated', { action: 'culture_deleted', id }, 'ALL');
  res.json({ ok: true });
});

// ===================== RAWAT JALAN (SIM-RAWAT JALAN) =====================
function ensureRajalState(): RajalStateBundle {
  if (!state.rajal) {
    state.rajal = createInitialRajalSeed();
    saveState(state);
  } else if (ensureRajalStateUpgraded(state.rajal)) {
    saveState(state);
  }
  return state.rajal;
}

function asRajalYesNo(v: unknown): RajalYesNo {
  return v === 'Ya' || v === true || v === 'true' ? 'Ya' : 'Tidak';
}

function requireRajalAccess(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!canAccessRajalModule(req.user)) {
    res.status(403).json({ error: 'Anda tidak memiliki hak akses ke modul Rawat Jalan.' });
    return;
  }
  next();
}

// Public Zero-PII TV Display endpoint
app.get('/api/public/rajal-tv', (_req, res) => {
  const rajal = ensureRajalState();
  res.json(computeRajalPublicTvPayload(rajal, getWibToday()));
});

app.get('/api/rajal/bootstrap', requireAuth, requireRajalAccess, (_req, res) => {
  const rajal = ensureRajalState();
  res.json({
    ...rajal,
    serverTime: new Date().toISOString(),
  });
});

app.get('/api/rajal/patients/lookup/:noRm', requireAuth, requireRajalAccess, (req, res) => {
  const rajal = ensureRajalState();
  const noRm = decodeURIComponent(req.params.noRm || '').trim().toLowerCase();
  const matched = rajal.visits
    .filter((v) => v.noRm.toLowerCase() === noRm)
    .sort((a, b) => (b.tanggal + b.jamDaftar).localeCompare(a.tanggal + a.jamDaftar));
  if (matched.length === 0) {
    res.json({ found: false });
    return;
  }
  const latest = matched[0];
  res.json({
    found: true,
    patient: {
      noRm: latest.noRm,
      namaPasien: latest.namaPasien,
      nik: latest.nik || '',
      jk: latest.jk,
      tglLahir: latest.tglLahir,
      umur: latest.umur,
      jaminan: latest.jaminan,
      totalKunjungan: matched.length,
      lastTanggal: latest.tanggal,
      lastPoli: latest.kodePoli,
    },
  });
});

app.post('/api/rajal/visits', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditRajalOperational(user)) {
    res.status(403).json({ error: 'Role Manajemen hanya memiliki akses baca pada transaksi kunjungan.' });
    return;
  }
  const rajal = ensureRajalState();
  const b = (req.body || {}) as Record<string, unknown>;
  const kodePoli = String(b.kodePoli || '').trim();
  if (!kodePoli || !canAccessRajalPoli(user, kodePoli)) {
    res.status(403).json({ error: 'Anda tidak memiliki hak akses input untuk poliklinik ini.' });
    return;
  }
  const noRm = String(b.noRm || '').trim();
  const namaPasien = String(b.namaPasien || '').trim();
  if (!noRm || !namaPasien) {
    res.status(400).json({ error: 'No. RM dan Nama Pasien wajib diisi.' });
    return;
  }
  const tanggal = String(b.tanggal || getWibToday()).slice(0, 10);
  const jamDaftar = String(b.jamDaftar || '08:00').slice(0, 5);
  const jamSkrining = String(b.jamSkrining || '').slice(0, 5);
  const jamDokter = String(b.jamDokter || '').slice(0, 5);
  const jamSelesai = String(b.jamSelesai || '').slice(0, 5);
  const eksklusiWtrj = Boolean(b.eksklusiWtrj);
  const wtrjMenit = jamDokter ? computeWtrjMinutes(jamDaftar, jamDokter) : null;
  const tglLahir = String(b.tglLahir || '').slice(0, 10);
  const visit: RajalVisit = {
    id: `RJ-KJ-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tanggal,
    sesiPelayanan: b.sesiPelayanan === 'Siang' ? 'Siang' : 'Pagi',
    kodePoli,
    noRm,
    namaPasien,
    nik: String(b.nik || '').replace(/\D+/g, '').slice(0, 16),
    jk: b.jk === 'P' ? 'P' : 'L',
    tglLahir,
    umur: Number(b.umur) || calcAgeYears(tglLahir),
    jenisPasien: b.jenisPasien === 'Baru' ? 'Baru' : 'Lama',
    caraDaftar: String(b.caraDaftar || 'Loket / APM Mandiri'),
    jaminan: String(b.jaminan || 'BPJS Kesehatan'),
    dpjp: String(b.dpjp || ''),
    jamDaftar,
    jamSkrining,
    jamDokter,
    jamSelesai,
    wtrjMenit,
    statusWtrj: computeStatusWtrj(wtrjMenit, eksklusiWtrj),
    penyebabTungguLama: String(b.penyebabTungguLama || ''),
    eksklusiWtrj,
    icd10: String(b.icd10 || ''),
    diagnosa: String(b.diagnosa || ''),
    penunjangLab: Boolean(b.penunjangLab),
    penunjangRad: Boolean(b.penunjangRad),
    penunjangFarmasi: Boolean(b.penunjangFarmasi),
    rmeLengkap24j: b.rmeLengkap24j !== false,
    asesmenRisikoJatuh: b.asesmenRisikoJatuh !== false,
    skriningRisikoJatuh:
      b.skriningRisikoJatuh === 'Tinggi' || b.skriningRisikoJatuh === 'Sedang' ? b.skriningRisikoJatuh : 'Rendah',
    jenisInsiden: normalizeRajalJenisInsiden(b.jenisInsiden),
    disposisi: String(b.disposisi || 'Pulang (Selesai Pelayanan)'),
    statusKunjungan: (b.statusKunjungan as RajalVisit['statusKunjungan']) || (jamSelesai ? 'Selesai' : 'Menunggu'),
    catatan: String(b.catatan || ''),
    createdBy: user.username,
    updatedAt: new Date().toISOString(),
  };
  rajal.visits.unshift(visit);
  saveState(state);
  pushAudit(user, 'INSERT', 'rajal_visits', visit.id, 'RJ', `Mencatat kunjungan Rajal ${kodePoli} (${noRm})`, null, { kodePoli, statusWtrj: visit.statusWtrj });
  broadcastEvent('rajal:updated', { action: 'visit_created', id: visit.id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'rajal_synced' }, 'ALL');
  res.status(201).json({ visit });
});

app.put('/api/rajal/visits/:id', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditRajalOperational(user)) {
    res.status(403).json({ error: 'Role Manajemen hanya memiliki akses baca.' });
    return;
  }
  const rajal = ensureRajalState();
  const id = String(req.params.id || '');
  const idx = rajal.visits.findIndex((v) => v.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Data kunjungan tidak ditemukan.' });
    return;
  }
  const cur = rajal.visits[idx];
  const b = (req.body || {}) as Record<string, unknown>;
  const nextPoli = String(b.kodePoli || cur.kodePoli);
  if (!canAccessRajalPoli(user, cur.kodePoli) || !canAccessRajalPoli(user, nextPoli)) {
    res.status(403).json({ error: 'Anda tidak memiliki hak akses mengubah kunjungan poliklinik ini.' });
    return;
  }
  const jamDaftar = String(b.jamDaftar ?? cur.jamDaftar).slice(0, 5);
  const jamDokter = String(b.jamDokter ?? cur.jamDokter).slice(0, 5);
  const eksklusiWtrj = b.eksklusiWtrj !== undefined ? Boolean(b.eksklusiWtrj) : cur.eksklusiWtrj;
  const wtrjMenit = jamDokter ? computeWtrjMinutes(jamDaftar, jamDokter) : null;
  const tglLahir = String(b.tglLahir ?? cur.tglLahir).slice(0, 10);
  const updated: RajalVisit = {
    ...cur,
    ...b,
    id: cur.id,
    sesiPelayanan: b.sesiPelayanan === 'Siang' ? 'Siang' : b.sesiPelayanan === 'Pagi' ? 'Pagi' : cur.sesiPelayanan || 'Pagi',
    nik: b.nik !== undefined ? String(b.nik || '').replace(/\D+/g, '').slice(0, 16) : cur.nik || '',
    kodePoli: nextPoli,
    tglLahir,
    umur: b.umur !== undefined ? Number(b.umur) : calcAgeYears(tglLahir),
    jamDaftar,
    jamDokter,
    eksklusiWtrj,
    wtrjMenit,
    statusWtrj: computeStatusWtrj(wtrjMenit, eksklusiWtrj),
    jenisInsiden: normalizeRajalJenisInsiden(b.jenisInsiden ?? cur.jenisInsiden),
    updatedAt: new Date().toISOString(),
  };
  rajal.visits[idx] = updated;
  saveState(state);
  pushAudit(user, 'UPDATE', 'rajal_visits', updated.id, 'RJ', `Memperbarui kunjungan Rajal ${nextPoli}`, null, { kodePoli: nextPoli, statusWtrj: updated.statusWtrj });
  broadcastEvent('rajal:updated', { action: 'visit_updated', id: updated.id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'rajal_synced' }, 'ALL');
  res.json({ visit: updated });
});

app.delete('/api/rajal/visits/:id', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRajal(user)) {
    res.status(403).json({ error: 'Role Anda tidak memiliki izin menghapus kunjungan.' });
    return;
  }
  const rajal = ensureRajalState();
  const id = String(req.params.id || '');
  const idx = rajal.visits.findIndex((v) => v.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Data kunjungan tidak ditemukan.' });
    return;
  }
  if (!canAccessRajalPoli(user, rajal.visits[idx].kodePoli)) {
    res.status(403).json({ error: 'Anda tidak memiliki hak akses menghapus kunjungan poliklinik ini.' });
    return;
  }
  rajal.visits.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'rajal_visits', id, 'RJ', `Menghapus kunjungan Rajal ${id}`, null, null);
  broadcastEvent('rajal:updated', { action: 'visit_deleted', id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'rajal_synced' }, 'ALL');
  res.json({ ok: true });
});

app.post('/api/rajal/jam-buka', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditRajalOperational(user)) {
    res.status(403).json({ error: 'Role Manajemen hanya memiliki akses baca.' });
    return;
  }
  const rajal = ensureRajalState();
  const b = (req.body || {}) as Record<string, unknown>;
  const kodePoli = String(b.kodePoli || '').trim();
  if (!kodePoli || !canAccessRajalPoli(user, kodePoli)) {
    res.status(403).json({ error: 'Anda tidak memiliki akses input jam buka poliklinik ini.' });
    return;
  }
  const poli = rajal.polis.find((p) => p.kodePoli === kodePoli);
  const jamStandar = String(b.jamStandar || poli?.jamBukaStd || '07:30').slice(0, 5);
  const jamAktual = String(b.jamAktual || jamStandar).slice(0, 5);
  const override = b.status === 'Tidak Praktik' ? 'Tidak Praktik' : undefined;
  const meta = computeJamBukaMeta(jamStandar, jamAktual, override);
  const item: RajalJamBuka = {
    id: `RJ-JB-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tanggal: String(b.tanggal || getWibToday()).slice(0, 10),
    kodePoli,
    dpjp: String(b.dpjp || poli?.dpjpUtama || ''),
    jamStandar,
    jamAktual,
    selisihMenit: meta.selisihMenit,
    status: meta.status,
    alasan: String(b.alasan || ''),
    tindakLanjut: String(b.tindakLanjut || ''),
    createdBy: user.username,
    updatedAt: new Date().toISOString(),
  };
  const existingIdx = rajal.jamBuka.findIndex((j) => j.tanggal === item.tanggal && j.kodePoli === item.kodePoli);
  if (existingIdx >= 0) {
    item.id = rajal.jamBuka[existingIdx].id;
    rajal.jamBuka[existingIdx] = item;
  } else {
    rajal.jamBuka.unshift(item);
  }
  saveState(state);
  pushAudit(user, existingIdx >= 0 ? 'UPDATE' : 'INSERT', 'rajal_jam_buka', item.id, 'RJ', `Jam buka ${kodePoli}: ${item.jamAktual} (${item.status})`, null, item as unknown as Record<string, unknown>);
  broadcastEvent('rajal:updated', { action: 'jam_buka_saved', id: item.id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'rajal_synced' }, 'ALL');
  res.json({ jamBuka: item });
});

app.delete('/api/rajal/jam-buka/:id', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRajal(user)) {
    res.status(403).json({ error: 'Role Anda tidak memiliki izin menghapus log jam buka.' });
    return;
  }
  const rajal = ensureRajalState();
  const id = String(req.params.id || '');
  const idx = rajal.jamBuka.findIndex((j) => j.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Log jam buka tidak ditemukan.' });
    return;
  }
  rajal.jamBuka.splice(idx, 1);
  saveState(state);
  broadcastEvent('rajal:updated', { action: 'jam_buka_deleted', id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'rajal_synced' }, 'ALL');
  res.json({ ok: true });
});

app.post('/api/rajal/sensus/close', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditRajalOperational(user)) {
    res.status(403).json({ error: 'Role Manajemen hanya memiliki akses baca.' });
    return;
  }
  const rajal = ensureRajalState();
  const b = (req.body || {}) as Record<string, unknown>;
  const kodePoli = String(b.kodePoli || '').trim();
  if (!kodePoli || !canAccessRajalPoli(user, kodePoli)) {
    res.status(403).json({ error: 'Anda tidak memiliki akses menutup sensus poliklinik ini.' });
    return;
  }
  const tanggal = String(b.tanggal || getWibToday()).slice(0, 10);
  const visits = rajal.visits.filter((v) => v.tanggal === tanggal && v.kodePoli === kodePoli);
  const active = visits.filter((v) => v.statusKunjungan !== 'Batal');
  const wEligible = active.filter((v) => !v.eksklusiWtrj && v.wtrjMenit !== null);
  const waktuTutup = String(b.waktuTutup || getWibNowHhmm()).slice(0, 5);
  const [hh, mm] = waktuTutup.split(':').map(Number);
  const late = Number.isFinite(hh) && (hh > 14 || (hh === 14 && (mm || 0) > 15));
  const sensusItem: RajalSensus = {
    id: `RJ-SN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tanggal,
    kodePoli,
    totalKunjungan: visits.length,
    pasienBaru: visits.filter((v) => v.jenisPasien === 'Baru').length,
    pasienLama: visits.filter((v) => v.jenisPasien === 'Lama').length,
    totalSelesai: visits.filter((v) => v.statusKunjungan === 'Selesai').length,
    totalBatal: visits.filter((v) => v.statusKunjungan === 'Batal').length,
    avgWtrjMenit:
      wEligible.length > 0
        ? Number((wEligible.reduce((s, v) => s + (v.wtrjMenit ?? 0), 0) / wEligible.length).toFixed(1))
        : 0,
    patuhWtrjCount: wEligible.filter((v) => (v.wtrjMenit ?? 999) <= 60).length,
    statusTutup: late ? 'Tutup Terlambat' : 'Tutup Tepat Waktu',
    waktuTutup,
    catatan: String(b.catatan || ''),
    closedBy: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  };
  const existingIdx = rajal.sensus.findIndex((s) => s.tanggal === tanggal && s.kodePoli === kodePoli);
  if (existingIdx >= 0) {
    sensusItem.id = rajal.sensus[existingIdx].id;
    rajal.sensus[existingIdx] = sensusItem;
  } else {
    rajal.sensus.unshift(sensusItem);
  }
  saveState(state);
  pushAudit(user, 'INSERT', 'rajal_sensus', sensusItem.id, 'RJ', `Tutup poli ${kodePoli} tanggal ${tanggal}`, null, sensusItem as unknown as Record<string, unknown>);
  broadcastEvent('rajal:updated', { action: 'sensus_closed', id: sensusItem.id }, 'ALL');
  res.json({ sensus: sensusItem });
});

app.post('/api/rajal/identifikasi', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditRajalOperational(user)) {
    res.status(403).json({ error: 'Role Manajemen hanya memiliki akses baca.' });
    return;
  }
  const rajal = ensureRajalState();
  const b = (req.body || {}) as Record<string, unknown>;
  const kodePoli = String(b.kodePoli || '').trim();
  if (!kodePoli || !canAccessRajalPoli(user, kodePoli)) {
    res.status(403).json({ error: 'Anda tidak memiliki akses input survey poliklinik ini.' });
    return;
  }
  const tn = asRajalYesNo(b.tanyaNama);
  const tl = asRajalYesNo(b.tanyaTglLahir);
  const vb = asRajalYesNo(b.verbal);
  const vs = asRajalYesNo(b.visual);
  const survey: RajalIdentifikasiSurvey = {
    id: `RJ-ID-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tanggal: String(b.tanggal || getWibToday()).slice(0, 10),
    kodePoli,
    profesi: String(b.profesi || 'Perawat'),
    namaPetugas: String(b.namaPetugas || ''),
    momen: String(b.momen || 'Sebelum Pemeriksaan Pasien'),
    noRm: String(b.noRm || ''),
    tanyaNama: tn,
    tanyaTglLahir: tl,
    verbal: vb,
    visual: vs,
    patuh: computeIdentifikasiPatuh(tn, tl, vb, vs),
    catatan: String(b.catatan || ''),
    observer: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  };
  rajal.identifikasi.unshift(survey);
  saveState(state);
  pushAudit(user, 'INSERT', 'rajal_identifikasi', survey.id, 'RJ', `Survey Identifikasi ${kodePoli} (${survey.patuh ? 'Patuh' : 'Tidak Patuh'})`, null, survey as unknown as Record<string, unknown>);
  broadcastEvent('rajal:updated', { action: 'identifikasi_created', id: survey.id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'rajal_synced' }, 'ALL');
  res.status(201).json({ survey });
});

app.post('/api/rajal/identifikasi/batch', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditRajalOperational(user)) {
    res.status(403).json({ error: 'Role Manajemen hanya memiliki akses baca.' });
    return;
  }
  const rajal = ensureRajalState();
  const b = (req.body || {}) as Record<string, unknown>;
  const kodePoli = String(b.kodePoli || '').trim();
  if (!kodePoli || !canAccessRajalPoli(user, kodePoli)) {
    res.status(403).json({ error: 'Anda tidak memiliki akses input survey poliklinik ini.' });
    return;
  }
  const items = Array.isArray(b.items) ? (b.items as Array<Record<string, unknown>>) : [];
  if (items.length === 0) {
    res.status(400).json({ error: 'Pilih minimal satu momen observasi.' });
    return;
  }
  if (items.length > 20) {
    res.status(400).json({ error: 'Maksimal 20 momen per penyimpanan batch.' });
    return;
  }
  const tanggal = String(b.tanggal || getWibToday()).slice(0, 10);
  const noRm = String(b.noRm || '').trim();
  const profesi = String(b.profesi || 'Perawat').trim();
  const namaPetugas = String(b.namaPetugas || '').trim();
  const nowIso = new Date().toISOString();
  const created: RajalIdentifikasiSurvey[] = [];
  items.forEach((raw, idx) => {
    const tn = asRajalYesNo(raw.tanyaNama);
    const tl = asRajalYesNo(raw.tanyaTglLahir);
    const vb = asRajalYesNo(raw.verbal);
    const vs = asRajalYesNo(raw.visual);
    const rowPoli = String(raw.kodePoli || kodePoli).trim();
    if (!canAccessRajalPoli(user, rowPoli)) return;
    const survey: RajalIdentifikasiSurvey = {
      id: `RJ-ID-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
      tanggal,
      kodePoli: rowPoli,
      profesi: String(raw.profesi || profesi),
      namaPetugas: String(raw.namaPetugas || namaPetugas),
      momen: String(raw.momen || 'Sebelum Pemeriksaan Pasien'),
      noRm: String(raw.noRm || noRm),
      tanyaNama: tn,
      tanyaTglLahir: tl,
      verbal: vb,
      visual: vs,
      patuh: computeIdentifikasiPatuh(tn, tl, vb, vs),
      catatan: String(raw.catatan || b.catatan || ''),
      observer: user.namaLengkap,
      updatedAt: nowIso,
    };
    rajal.identifikasi.unshift(survey);
    created.push(survey);
  });
  if (created.length === 0) {
    res.status(403).json({ error: 'Tidak ada observasi yang diizinkan untuk disimpan.' });
    return;
  }
  saveState(state);
  pushAudit(user, 'INSERT', 'rajal_identifikasi', created[0].id, 'RJ', `Batch Survey Identifikasi ${kodePoli} (${created.length} momen)`, null, { count: created.length, kodePoli });
  broadcastEvent('rajal:updated', { action: 'identifikasi_batch_created', count: created.length }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'rajal_synced' }, 'ALL');
  res.status(201).json({ surveys: created, count: created.length });
});

app.delete('/api/rajal/identifikasi/:id', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRajal(user)) {
    res.status(403).json({ error: 'Role Anda tidak memiliki izin menghapus observasi.' });
    return;
  }
  const rajal = ensureRajalState();
  const id = String(req.params.id || '');
  const idx = rajal.identifikasi.findIndex((s) => s.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Observasi tidak ditemukan.' });
    return;
  }
  rajal.identifikasi.splice(idx, 1);
  saveState(state);
  broadcastEvent('rajal:updated', { action: 'identifikasi_deleted', id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'rajal_synced' }, 'ALL');
  res.json({ ok: true });
});

app.post('/api/rajal/logs', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  const b = (req.body || {}) as Record<string, unknown>;
  if (b.kategori !== 'LAPORAN' && !canEditRajalOperational(user)) {
    res.status(403).json({ error: 'Role Manajemen hanya memiliki akses baca log operasional.' });
    return;
  }
  const rajal = ensureRajalState();
  const judul = String(b.judul || '').trim();
  if (!judul) {
    res.status(400).json({ error: 'Judul log wajib diisi.' });
    return;
  }
  const logItem: RajalSkpKendalaLog = {
    id: `RJ-LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tanggal: String(b.tanggal || getWibToday()).slice(0, 10),
    kategori: (b.kategori as RajalSkpKendalaLog['kategori']) || 'SKP',
    kodePoli: String(b.kodePoli || 'ALL'),
    judul,
    subKategori: String(b.subKategori || 'SKP-1'),
    nilaiNumerik: b.nilaiNumerik === null || b.nilaiNumerik === '' || b.nilaiNumerik === undefined ? null : Number(b.nilaiNumerik),
    denominator: b.denominator === null || b.denominator === '' || b.denominator === undefined ? null : Number(b.denominator),
    status: (b.status as RajalSkpKendalaLog['status']) || 'Open',
    uraian: String(b.uraian || ''),
    rtlPdsa: String(b.rtlPdsa || ''),
    pic: String(b.pic || user.namaLengkap),
    targetSelesai: String(b.targetSelesai || '').slice(0, 10),
    createdBy: user.username,
    updatedAt: new Date().toISOString(),
  };
  rajal.logs.unshift(logItem);
  saveState(state);
  pushAudit(user, 'INSERT', 'rajal_logs', logItem.id, 'RJ', `Menambahkan log ${logItem.kategori}: ${logItem.judul}`, null, logItem as unknown as Record<string, unknown>);
  broadcastEvent('rajal:updated', { action: 'log_created', id: logItem.id }, 'ALL');
  res.status(201).json({ log: logItem });
});

app.put('/api/rajal/logs/:id', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditRajalOperational(user)) {
    res.status(403).json({ error: 'Role Manajemen hanya memiliki akses baca.' });
    return;
  }
  const rajal = ensureRajalState();
  const id = String(req.params.id || '');
  const idx = rajal.logs.findIndex((l) => l.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Log tidak ditemukan.' });
    return;
  }
  const updated: RajalSkpKendalaLog = {
    ...rajal.logs[idx],
    ...((req.body || {}) as Record<string, unknown>),
    id,
    updatedAt: new Date().toISOString(),
  };
  rajal.logs[idx] = updated;
  saveState(state);
  broadcastEvent('rajal:updated', { action: 'log_updated', id }, 'ALL');
  res.json({ log: updated });
});

app.delete('/api/rajal/logs/:id', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteRajal(user)) {
    res.status(403).json({ error: 'Role Anda tidak memiliki izin menghapus log.' });
    return;
  }
  const rajal = ensureRajalState();
  const id = String(req.params.id || '');
  const idx = rajal.logs.findIndex((l) => l.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Log tidak ditemukan.' });
    return;
  }
  rajal.logs.splice(idx, 1);
  saveState(state);
  broadcastEvent('rajal:updated', { action: 'log_deleted', id }, 'ALL');
  res.json({ ok: true });
});

app.put('/api/rajal/master/polis', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRajalMaster(user)) {
    res.status(403).json({ error: 'Hanya Super Admin, Manajemen, atau Ka. Instalasi yang dapat mengubah master poliklinik.' });
    return;
  }
  const rajal = ensureRajalState();
  const b = (req.body || {}) as Record<string, unknown>;
  const kodePoli = String(b.kodePoli || '').trim().toUpperCase();
  if (!kodePoli) {
    res.status(400).json({ error: 'Kode poliklinik wajib diisi.' });
    return;
  }
  const next: RajalPoli = {
    kodePoli,
    namaPoli: String(b.namaPoli || kodePoli).trim(),
    lokasi: String(b.lokasi || 'Lantai 1').trim(),
    isKlinis: b.isKlinis !== false,
    jamBukaStd: String(b.jamBukaStd || '07:30').slice(0, 5),
    jamTutupStd: String(b.jamTutupStd || '14:30').slice(0, 5),
    hariPraktik: String(b.hariPraktik || 'Senin - Jumat'),
    dpjpUtama: String(b.dpjpUtama || ''),
    kuotaHarian: Math.max(0, Number(b.kuotaHarian) || 0),
    statusAktif: b.statusAktif !== false,
  };
  const idx = rajal.polis.findIndex((p) => p.kodePoli === kodePoli);
  if (idx >= 0) rajal.polis[idx] = next;
  else rajal.polis.push(next);
  saveState(state);
  broadcastEvent('rajal:updated', { action: 'master_poli_saved', kodePoli }, 'ALL');
  res.json({ polis: rajal.polis });
});

app.post('/api/rajal/master/polis', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRajalMaster(user)) {
    res.status(403).json({ error: 'Hanya Super Admin, Manajemen, atau Ka. Instalasi yang dapat menambah master poliklinik.' });
    return;
  }
  const rajal = ensureRajalState();
  const b = (req.body || {}) as Record<string, unknown>;
  const kodePoli = String(b.kodePoli || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!kodePoli) {
    res.status(400).json({ error: 'Kode poliklinik wajib diisi (huruf/angka/tanda hubung).' });
    return;
  }
  if (rajal.polis.some((p) => p.kodePoli === kodePoli)) {
    res.status(409).json({ error: `Kode poliklinik ${kodePoli} sudah terdaftar.` });
    return;
  }
  const next: RajalPoli = {
    kodePoli,
    namaPoli: String(b.namaPoli || kodePoli).trim(),
    lokasi: String(b.lokasi || 'Lantai 1').trim(),
    isKlinis: b.isKlinis !== false,
    jamBukaStd: String(b.jamBukaStd || '07:30').slice(0, 5),
    jamTutupStd: String(b.jamTutupStd || '14:30').slice(0, 5),
    hariPraktik: String(b.hariPraktik || 'Senin - Jumat'),
    dpjpUtama: String(b.dpjpUtama || ''),
    kuotaHarian: Math.max(0, Number(b.kuotaHarian) || 30),
    statusAktif: b.statusAktif !== false,
  };
  rajal.polis.push(next);
  saveState(state);
  pushAudit(user, 'INSERT', 'rajal_master_polis', kodePoli, 'RJ', `Menambah master poliklinik ${next.namaPoli}`, null, next as unknown as Record<string, unknown>);
  broadcastEvent('rajal:updated', { action: 'master_poli_created', kodePoli }, 'ALL');
  res.status(201).json({ poli: next, polis: rajal.polis });
});

app.delete('/api/rajal/master/polis/:kodePoli', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRajalMaster(user)) {
    res.status(403).json({ error: 'Hanya Super Admin, Manajemen, atau Ka. Instalasi yang dapat menghapus master poliklinik.' });
    return;
  }
  const rajal = ensureRajalState();
  const kodePoli = decodeURIComponent(req.params.kodePoli || '').trim().toUpperCase();
  const idx = rajal.polis.findIndex((p) => p.kodePoli === kodePoli);
  if (idx === -1) {
    res.status(404).json({ error: 'Poliklinik tidak ditemukan.' });
    return;
  }
  const hasVisits = rajal.visits.some((v) => v.kodePoli === kodePoli);
  if (hasVisits) {
    res.status(409).json({
      error: `Poliklinik ${kodePoli} sudah memiliki riwayat kunjungan. Nonaktifkan statusnya sebagai ganti menghapus.`,
    });
    return;
  }
  rajal.polis.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'rajal_master_polis', kodePoli, 'RJ', `Menghapus master poliklinik ${kodePoli}`, null, null);
  broadcastEvent('rajal:updated', { action: 'master_poli_deleted', kodePoli }, 'ALL');
  res.json({ polis: rajal.polis });
});

app.post('/api/rajal/master/references', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRajalMaster(user)) {
    res.status(403).json({ error: 'Hanya Super Admin, Manajemen, atau Ka. Instalasi yang dapat mengubah referensi.' });
    return;
  }
  const rajal = ensureRajalState();
  const b = (req.body || {}) as Record<string, unknown>;
  const item: RajalRefItem = {
    id: String(b.id || `RJREF-${Date.now()}`),
    kategori: (b.kategori as RajalRefItem['kategori']) || 'ICD10',
    kode: String(b.kode || '').trim(),
    label: String(b.label || '').trim(),
    extra: String(b.extra || '').trim(),
    statusAktif: b.statusAktif !== false,
  };
  if (!item.kode || !item.label) {
    res.status(400).json({ error: 'Kode dan label referensi wajib diisi.' });
    return;
  }
  const idx = rajal.references.findIndex((r) => r.id === item.id);
  if (idx >= 0) rajal.references[idx] = item;
  else rajal.references.push(item);
  saveState(state);
  broadcastEvent('rajal:updated', { action: 'master_ref_saved', id: item.id }, 'ALL');
  res.json({ references: rajal.references });
});

app.delete('/api/rajal/master/references/:id', requireAuth, requireRajalAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageRajalMaster(user)) {
    res.status(403).json({ error: 'Hanya Super Admin, Manajemen, atau Ka. Instalasi yang dapat menghapus referensi.' });
    return;
  }
  const rajal = ensureRajalState();
  const id = decodeURIComponent(req.params.id || '');
  rajal.references = rajal.references.filter((r) => r.id !== id);
  saveState(state);
  broadcastEvent('rajal:updated', { action: 'master_ref_deleted', id }, 'ALL');
  res.json({ references: rajal.references });
});

// ===================== INSTALASI BEDAH SENTRAL (SIM-IBS) =====================
function ensureIbsState(): IbsStateBundle {
  if (!state.ibs) {
    state.ibs = createInitialIbsSeed();
  }
  return state.ibs;
}

function syncIbsRoomStatuses(ibs: IbsStateBundle): IbsKamarOk[] {
  const today = getIbsWibToday();
  return ibs.kamarOk.map((room) => {
    const activeOp = ibs.operations.find(
      (o) => o.tglOperasi === today && o.kamarOk === room.kodeOk && o.statusPelaksanaan === 'Berlangsung'
    );
    if (activeOp) {
      return { ...room, statusSaatIni: 'SEDANG_OPERASI' as IbsRoomStatus, idOperasiAktif: activeOp.idOperasi };
    }
    if (room.statusSaatIni === 'SEDANG_OPERASI') {
      return { ...room, statusSaatIni: 'READY' as IbsRoomStatus, idOperasiAktif: '' };
    }
    return room;
  });
}

function requireIbsAccess(req: AuthedRequest, res: express.Response, next: express.NextFunction): void {
  if (!canAccessIbsModule(req.user)) {
    res.status(403).json({
      error: 'Akses modul IBS ditolak. Hanya Admin, Manajemen, Ka. Instalasi, dan unit IBS (MOD dikecualikan).',
    });
    return;
  }
  next();
}

app.get('/api/public/ibs-tv', (_req, res) => {
  const ibs = ensureIbsState();
  res.json(computeIbsPublicTvPayload(ibs, getIbsWibToday()));
});

app.get('/api/ibs/bootstrap', requireAuth, requireIbsAccess, (_req, res) => {
  const ibs = ensureIbsState();
  res.json({ ...ibs, storageMode: 'server' });
});

app.post('/api/ibs/operations', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteIbsOperations(user)) {
    res.status(403).json({ error: 'Anda hanya memiliki akses lihat pada modul IBS.' });
    return;
  }
  const ibs = ensureIbsState();
  const targets = extractIbsTargets(ibs.referensi);
  const incoming = req.body as IbsOperation;
  if (!incoming.namaPasien?.trim() || !incoming.namaTindakanOperasi?.trim()) {
    res.status(400).json({ error: 'Nama pasien dan nama tindakan operasi wajib diisi.' });
    return;
  }
  const now = new Date();
  const op = enrichIbsOperation(
    {
      ...incoming,
      idOperasi: incoming.idOperasi?.trim() || `IBS-${now.getFullYear()}-${String(Date.now()).slice(-6)}`,
      timestampInput: now.toISOString(),
      petugasInput: user.namaLengkap,
    },
    targets
  );
  ibs.operations.unshift(op);
  ibs.kamarOk = syncIbsRoomStatuses(ibs);
  ibs.updatedAt = now.toISOString();
  saveState(state);
  pushAudit(user, 'INSERT', 'ibs_operations', op.idOperasi, 'IBS', `Mencatat operasi IBS ${op.kamarOk} (${op.noRm})`, null, { status: op.statusPelaksanaan, kamarOk: op.kamarOk });
  broadcastEvent('ibs:updated', { action: 'op_created', id: op.idOperasi }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'ibs_synced' }, 'ALL');
  res.json({ operation: op, kamarOk: ibs.kamarOk });
});

app.put('/api/ibs/operations/:id', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteIbsOperations(user)) {
    res.status(403).json({ error: 'Anda hanya memiliki akses lihat pada modul IBS.' });
    return;
  }
  const ibs = ensureIbsState();
  const id = decodeURIComponent(req.params.id || '');
  const idx = ibs.operations.findIndex((o) => o.idOperasi === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Data operasi IBS tidak ditemukan.' });
    return;
  }
  const targets = extractIbsTargets(ibs.referensi);
  const updated = enrichIbsOperation({ ...ibs.operations[idx], ...(req.body as Partial<IbsOperation>), idOperasi: id }, targets);
  ibs.operations[idx] = updated;
  ibs.kamarOk = syncIbsRoomStatuses(ibs);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'UPDATE', 'ibs_operations', id, 'IBS', `Memperbarui operasi IBS ${id}`, null, { status: updated.statusPelaksanaan });
  broadcastEvent('ibs:updated', { action: 'op_updated', id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'ibs_synced' }, 'ALL');
  res.json({ operation: updated, kamarOk: ibs.kamarOk });
});

app.post('/api/ibs/operations/:id/phase', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteIbsOperations(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki hak ubah fase operasi IBS.' });
    return;
  }
  const ibs = ensureIbsState();
  const id = decodeURIComponent(req.params.id || '');
  const idx = ibs.operations.findIndex((o) => o.idOperasi === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Data operasi IBS tidak ditemukan.' });
    return;
  }
  const targets = extractIbsTargets(ibs.referensi);
  const updated = enrichIbsOperation({ ...ibs.operations[idx], ...(req.body as Partial<IbsOperation>), idOperasi: id }, targets);
  ibs.operations[idx] = updated;
  ibs.kamarOk = syncIbsRoomStatuses(ibs);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'UPDATE', 'ibs_operations', id, 'IBS', `Update fase cepat IBS ${id} → ${updated.statusPelaksanaan}`, null, { status: updated.statusPelaksanaan });
  broadcastEvent('ibs:updated', { action: 'op_phase', id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'ibs_synced' }, 'ALL');
  res.json({ operation: updated, kamarOk: ibs.kamarOk });
});

app.delete('/api/ibs/operations/:id', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteIbsOperation(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Kepala Unit IBS yang dapat menghapus data operasi.' });
    return;
  }
  const ibs = ensureIbsState();
  const id = decodeURIComponent(req.params.id || '');
  ibs.operations = ibs.operations.filter((o) => o.idOperasi !== id);
  ibs.kamarOk = syncIbsRoomStatuses(ibs);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'DELETE', 'ibs_operations', id, 'IBS', `Menghapus operasi IBS ${id}`, null, null);
  broadcastEvent('ibs:updated', { action: 'op_deleted', id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'ibs_synced' }, 'ALL');
  res.json({ ok: true, kamarOk: ibs.kamarOk });
});

app.post('/api/ibs/rooms', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIbsMaster(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Ka. Unit IBS yang dapat menambah Kamar OK.' });
    return;
  }
  const ibs = ensureIbsState();
  const room = req.body as IbsKamarOk;
  if (!room.kodeOk?.trim() || !room.namaOk?.trim()) {
    res.status(400).json({ error: 'Kode dan nama Kamar OK wajib diisi.' });
    return;
  }
  if (ibs.kamarOk.some((r) => r.kodeOk === room.kodeOk.trim())) {
    res.status(409).json({ error: 'Kode Kamar OK sudah terdaftar.' });
    return;
  }
  ibs.kamarOk.push({ ...room, kodeOk: room.kodeOk.trim(), aktif: Boolean(room.aktif), statusSaatIni: room.statusSaatIni || 'READY', idOperasiAktif: '' });
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'room_created', id: room.kodeOk }, 'ALL');
  res.json({ kamarOk: ibs.kamarOk });
});

app.patch('/api/ibs/rooms/:kodeOk', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  const b = (req.body || {}) as Partial<IbsKamarOk>;
  const isToggleMaster = typeof b.aktif === 'boolean' || typeof b.namaOk === 'string';
  if (isToggleMaster && !canManageIbsMaster(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Ka. Unit IBS yang dapat mengubah konfigurasi Kamar OK.' });
    return;
  }
  if (!isToggleMaster && !canWriteIbsOperations(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mengubah status Kamar OK.' });
    return;
  }
  const ibs = ensureIbsState();
  const kodeOk = decodeURIComponent(req.params.kodeOk || '');
  const idx = ibs.kamarOk.findIndex((r) => r.kodeOk === kodeOk);
  if (idx === -1) {
    res.status(404).json({ error: 'Kamar OK tidak ditemukan.' });
    return;
  }
  ibs.kamarOk[idx] = { ...ibs.kamarOk[idx], ...b, kodeOk };
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'room_updated', id: kodeOk }, 'ALL');
  res.json({ room: ibs.kamarOk[idx], kamarOk: ibs.kamarOk });
});

app.delete('/api/ibs/rooms/:kodeOk', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIbsMaster(user)) {
    res.status(403).json({ error: 'Akses hapus Kamar OK ditolak.' });
    return;
  }
  const ibs = ensureIbsState();
  const kodeOk = decodeURIComponent(req.params.kodeOk || '');
  ibs.kamarOk = ibs.kamarOk.filter((r) => r.kodeOk !== kodeOk);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'room_deleted', id: kodeOk }, 'ALL');
  res.json({ kamarOk: ibs.kamarOk });
});

app.post('/api/ibs/shifts', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteIbsOperations(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin tutup shift IBS.' });
    return;
  }
  const ibs = ensureIbsState();
  const incoming = req.body as IbsShiftSensus;
  const [yStr, mStr] = (incoming.tanggal || getIbsWibToday()).split('-');
  const tahun = Number(yStr) || new Date().getFullYear();
  const periodeBulan = Math.min(12, Math.max(1, Number(mStr) || 1));
  const entry: IbsShiftSensus = {
    ...incoming,
    idSensus: incoming.idSensus || `SNS-${incoming.tanggal}-${incoming.shift.slice(0, 4)}`,
    tahun,
    periodeBulan,
    periodeTriwulan: Math.ceil(periodeBulan / 3),
    petugasPj: incoming.petugasPj || user.namaLengkap,
    timestampKonfirmasi: new Date().toISOString(),
  };
  const idx = ibs.shiftSensus.findIndex((s) => s.tanggal === entry.tanggal && s.shift === entry.shift);
  if (idx >= 0) ibs.shiftSensus[idx] = entry;
  else ibs.shiftSensus.unshift(entry);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'shift_saved', id: entry.idSensus }, 'ALL');
  res.json({ shift: entry, shiftSensus: ibs.shiftSensus });
});

app.post('/api/ibs/lingkungan', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteIbsOperations(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin input log lingkungan OK.' });
    return;
  }
  const ibs = ensureIbsState();
  const targets = extractIbsTargets(ibs.referensi);
  const incoming = req.body as IbsLingkunganSkpLog;
  const [yStr, mStr] = (incoming.tanggal || getIbsWibToday()).split('-');
  const tahun = Number(yStr) || new Date().getFullYear();
  const periodeBulan = Math.min(12, Math.max(1, Number(mStr) || 1));
  const suhuOk = Number(incoming.suhuOkC) || 0;
  const rh = Number(incoming.kelembapanPersen) || 0;
  const sesuai = suhuOk >= targets.suhuMin && suhuOk <= targets.suhuMax && rh >= targets.lembapMin && rh <= targets.lembapMax;
  const entry: IbsLingkunganSkpLog = {
    ...incoming,
    idLog: incoming.idLog || `ENV-${Date.now()}`,
    tahun,
    periodeBulan,
    periodeTriwulan: Math.ceil(periodeBulan / 3),
    suhuOkC: suhuOk,
    kelembapanPersen: rh,
    statusSuhuKelembapan: sesuai ? 'Sesuai Standar' : 'Di Luar Standar',
    petugasInput: incoming.petugasInput || user.namaLengkap,
  };
  ibs.lingkunganLogs.unshift(entry);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'env_saved', id: entry.idLog }, 'ALL');
  res.json({ log: entry, lingkunganLogs: ibs.lingkunganLogs });
});

app.post('/api/ibs/sdm', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteIbsOperations(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mengubah data SDM IBS.' });
    return;
  }
  const ibs = ensureIbsState();
  const incoming = req.body as IbsSdmRecord;
  const entry: IbsSdmRecord = {
    ...incoming,
    id: incoming.id || `SDM-${incoming.tahun}-${String(incoming.periodeBulan).padStart(2, '0')}-${Date.now()}`,
  };
  const idx = ibs.sdmRecords.findIndex(
    (r) => r.id === entry.id || (r.tahun === entry.tahun && r.periodeBulan === entry.periodeBulan && r.nama === entry.nama)
  );
  if (idx >= 0) ibs.sdmRecords[idx] = entry;
  else ibs.sdmRecords.push(entry);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'sdm_saved', id: entry.id }, 'ALL');
  res.json({ sdmRecords: ibs.sdmRecords });
});

app.post('/api/ibs/rtl', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteIbsOperations(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin menambah RTL IBS.' });
    return;
  }
  const ibs = ensureIbsState();
  const incoming = req.body as IbsKendalaRtl;
  const entry: IbsKendalaRtl = {
    ...incoming,
    id: incoming.id || `RTL-${Date.now()}`,
    pembuat: incoming.pembuat || user.namaLengkap,
    timestamp: new Date().toISOString(),
  };
  const idx = ibs.kendalaRtl.findIndex((r) => r.id === entry.id);
  if (idx >= 0) ibs.kendalaRtl[idx] = entry;
  else ibs.kendalaRtl.unshift(entry);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'rtl_saved', id: entry.id }, 'ALL');
  res.json({ kendalaRtl: ibs.kendalaRtl });
});

app.delete('/api/ibs/rtl/:id', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteIbsOperations(user)) {
    res.status(403).json({ error: 'Akses hapus RTL ditolak.' });
    return;
  }
  const ibs = ensureIbsState();
  const id = decodeURIComponent(req.params.id || '');
  ibs.kendalaRtl = ibs.kendalaRtl.filter((r) => r.id !== id);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'rtl_deleted', id }, 'ALL');
  res.json({ kendalaRtl: ibs.kendalaRtl });
});

app.post('/api/ibs/master/tindakan', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIbsMaster(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Ka. Unit IBS yang dapat mengubah master tindakan.' });
    return;
  }
  const ibs = ensureIbsState();
  const item = req.body as IbsTindakanMaster;
  if (!item.kodeTindakan?.trim() || !item.namaTindakan?.trim()) {
    res.status(400).json({ error: 'Kode dan nama tindakan wajib diisi.' });
    return;
  }
  const idx = ibs.tindakan.findIndex((t) => t.kodeTindakan === item.kodeTindakan);
  if (idx >= 0) ibs.tindakan[idx] = item;
  else ibs.tindakan.unshift(item);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'tindakan_saved', id: item.kodeTindakan }, 'ALL');
  res.json({ tindakan: ibs.tindakan });
});

app.delete('/api/ibs/master/tindakan/:kode', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIbsMaster(user)) {
    res.status(403).json({ error: 'Akses hapus master tindakan ditolak.' });
    return;
  }
  const ibs = ensureIbsState();
  const kode = decodeURIComponent(req.params.kode || '');
  ibs.tindakan = ibs.tindakan.filter((t) => t.kodeTindakan !== kode);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'tindakan_deleted', id: kode }, 'ALL');
  res.json({ tindakan: ibs.tindakan });
});

app.post('/api/ibs/master/referensi', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIbsMaster(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Ka. Unit IBS yang dapat mengubah master referensi.' });
    return;
  }
  const ibs = ensureIbsState();
  const incoming = req.body as IbsRefItem;
  if (!incoming.nilai?.trim()) {
    res.status(400).json({ error: 'Nilai referensi wajib diisi.' });
    return;
  }
  const entry: IbsRefItem = {
    ...incoming,
    id: incoming.id || `ref-${Date.now()}`,
    kode: incoming.kode || `REF-${String(Date.now()).slice(-4)}`,
  };
  const idx = ibs.referensi.findIndex((r) => r.id === entry.id);
  if (idx >= 0) ibs.referensi[idx] = entry;
  else ibs.referensi.push(entry);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'referensi_saved', id: entry.id }, 'ALL');
  res.json({ referensi: ibs.referensi });
});

app.delete('/api/ibs/master/referensi/:id', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageIbsMaster(user)) {
    res.status(403).json({ error: 'Akses hapus referensi ditolak.' });
    return;
  }
  const ibs = ensureIbsState();
  const id = decodeURIComponent(req.params.id || '');
  ibs.referensi = ibs.referensi.filter((r) => r.id !== id);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'referensi_deleted', id }, 'ALL');
  res.json({ referensi: ibs.referensi });
});

app.put('/api/ibs/signatories', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const ibs = ensureIbsState();
  ibs.signatories = { ...ibs.signatories, ...(req.body as Partial<IbsSignatories>) };
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('ibs:updated', { action: 'signatories_saved' }, 'ALL');
  res.json({ signatories: ibs.signatories });
});

app.post('/api/ibs/reports/log', requireAuth, requireIbsAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  const ibs = ensureIbsState();
  const b = (req.body || {}) as Partial<IbsReportLog>;
  const entry: IbsReportLog = {
    id: `RPT-${Date.now()}`,
    timestamp: new Date().toISOString(),
    jenis: b.jenis || 'PDF_A4',
    periodeLabel: String(b.periodeLabel || '-'),
    pembuat: user.namaLengkap,
    catatan: String(b.catatan || ''),
  };
  ibs.reportLogs.unshift(entry);
  ibs.reportLogs = ibs.reportLogs.slice(0, 60);
  ibs.updatedAt = new Date().toISOString();
  saveState(state);
  res.json({ reportLogs: ibs.reportLogs });
});

// ===================== LABORATORIUM (SIM-LABORATORIUM) =====================
function ensureLabState(): LabStateBundle {
  if (!state.lab) {
    state.lab = createInitialLabSeed();
    saveState(state);
    return state.lab;
  }
  const upgraded = ensureLabStateUpgraded(state.lab);
  if (upgraded.changed) {
    state.lab = upgraded.state;
    saveState(state);
  }
  return state.lab;
}

function ensureLabNuhaState(): LabNuhaArchiveBundle {
  if (!state.labNuha) {
    state.labNuha = createInitialLabNuhaSeed();
  }
  return state.labNuha;
}

function requireLabAccess(req: AuthedRequest, res: express.Response, next: express.NextFunction): void {
  if (!canAccessLabModule(req.user)) {
    res.status(403).json({
      error: 'Akses modul Laboratorium ditolak. Hanya Admin, Manajemen, Ka. Instalasi, dan unit LAB (MOD dikecualikan).',
    });
    return;
  }
  next();
}

// Endpoint publik Zero-PII untuk tab Antrean Lab di Layar TV
app.get('/api/public/lab-tv', (_req, res) => {
  const lab = ensureLabState();
  res.json(computeLabPublicTvPayload(lab, getLabWibToday()));
});

app.get('/api/lab/bootstrap', requireAuth, requireLabAccess, (_req, res) => {
  const lab = ensureLabState();
  const nuha = ensureLabNuhaState();
  res.json({ ...lab, nuha, storageMode: 'server' });
});

app.post('/api/lab/transactions', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Anda hanya memiliki akses lihat pada modul Laboratorium.' });
    return;
  }
  const lab = ensureLabState();
  const targets = extractLabTargets(lab.referensi);
  const incoming = req.body as LabTransaction;
  const now = new Date();
  const enriched = enrichLabTransaction(
    {
      ...incoming,
      idTransaksi: incoming.idTransaksi?.trim() || `LAB-${now.getFullYear()}-${String(Date.now()).slice(-6)}`,
      timestampInput: now.toISOString(),
      analisInput: incoming.analisInput || user.namaLengkap,
    },
    lab.masterTests,
    targets
  );
  lab.transactions.unshift(enriched);
  lab.updatedAt = now.toISOString();
  saveState(state);
  pushAudit(user, 'INSERT', 'lab_transactions', enriched.idTransaksi, 'LAB', `Input pemeriksaan Lab ${enriched.idTransaksi} (${enriched.jenisRequest})`, null, { status: enriched.statusSampel });
  broadcastEvent('lab:updated', { action: 'tx_created', id: enriched.idTransaksi }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'lab_synced' }, 'ALL');
  res.json({ transaction: enriched });
});

app.put('/api/lab/transactions/:id', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Anda hanya memiliki akses lihat pada modul Laboratorium.' });
    return;
  }
  const lab = ensureLabState();
  const id = req.params.id;
  const idx = lab.transactions.findIndex((t) => t.idTransaksi === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Transaksi Lab tidak ditemukan.' });
    return;
  }
  const targets = extractLabTargets(lab.referensi);
  const updated = enrichLabTransaction(
    { ...lab.transactions[idx], ...(req.body as Partial<LabTransaction>), idTransaksi: id },
    lab.masterTests,
    targets
  );
  lab.transactions[idx] = updated;
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'UPDATE', 'lab_transactions', id, 'LAB', `Update transaksi Lab ${id} → ${updated.statusSampel}`, null, { status: updated.statusSampel });
  broadcastEvent('lab:updated', { action: 'tx_updated', id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'lab_synced' }, 'ALL');
  res.json({ transaction: updated });
});

app.delete('/api/lab/transactions/:id', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteLabOperation(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Ka. Unit LAB yang dapat menghapus transaksi.' });
    return;
  }
  const lab = ensureLabState();
  const id = req.params.id;
  lab.transactions = lab.transactions.filter((t) => t.idTransaksi !== id);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'DELETE', 'lab_transactions', id, 'LAB', `Hapus transaksi Lab ${id}`, null, null);
  broadcastEvent('lab:updated', { action: 'tx_deleted', id }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'lab_synced' }, 'ALL');
  res.json({ ok: true });
});

app.post('/api/lab/kritis', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Akses tambah log nilai kritis ditolak.' });
    return;
  }
  const lab = ensureLabState();
  const targets = extractLabTargets(lab.referensi);
  const incoming = req.body as LabCriticalTbakLog;
  const tgl = incoming.tanggal || getLabWibToday();
  const [yStr, mStr] = tgl.split('-');
  const tahun = Number(yStr) || new Date().getFullYear();
  const bulan = Math.min(12, Math.max(1, Number(mStr) || 1));
  const durasi =
    hitungDurasiMenitLintasMalam(incoming.jamHasilValidasi, incoming.jamLaporUnitDpjp) ??
    Number(incoming.durasiLaporMenit || 0);
  const entry: LabCriticalTbakLog = {
    ...incoming,
    idKritis: incoming.idKritis || `TBAK-${Date.now()}`,
    tanggal: tgl,
    tahun,
    periodeBulan: bulan,
    periodeTriwulan: getLabQuarter(bulan),
    durasiLaporMenit: durasi,
    statusKepatuhan30Mnt:
      durasi <= targets.nilaiKritisMenit && Boolean(incoming.metodeTbakLengkap) ? 'Patuh' : 'Tidak Patuh',
    petugasPelapor: incoming.petugasPelapor || user.namaLengkap,
  };
  lab.kritisLogs.unshift(entry);
  lab.transactions = lab.transactions.map((t) =>
    t.idTransaksi === entry.idTransaksi ? { ...t, adaNilaiKritis: true } : t
  );
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'INSERT', 'lab_kritis_tbak', entry.idKritis, 'LAB', `Log nilai kritis TBAK ${entry.parameterKritis} (${entry.durasiLaporMenit} mnt)`, null, { status: entry.statusKepatuhan30Mnt });
  broadcastEvent('lab:updated', { action: 'kritis_created', id: entry.idKritis }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'lab_synced' }, 'ALL');
  res.json({ log: entry, kritisLogs: lab.kritisLogs });
});

app.delete('/api/lab/kritis/:id', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteLabOperation(user)) {
    res.status(403).json({ error: 'Akses hapus log kritis ditolak.' });
    return;
  }
  const lab = ensureLabState();
  lab.kritisLogs = lab.kritisLogs.filter((k) => k.idKritis !== req.params.id);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('lab:updated', { action: 'kritis_deleted' }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'lab_synced' }, 'ALL');
  res.json({ kritisLogs: lab.kritisLogs });
});

app.post('/api/lab/shifts', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Akses tutup shift Lab ditolak.' });
    return;
  }
  const lab = ensureLabState();
  const incoming = req.body as LabShiftSensus;
  const tgl = incoming.tanggal || getLabWibToday();
  const [yStr, mStr] = tgl.split('-');
  const tahun = Number(yStr) || new Date().getFullYear();
  const bulan = Math.min(12, Math.max(1, Number(mStr) || 1));
  const entry: LabShiftSensus = {
    ...incoming,
    idSensus: incoming.idSensus || `SNS-LAB-${tgl}-${incoming.sif.replace(/\s+/g, '')}`,
    tanggal: tgl,
    tahun,
    periodeBulan: bulan,
    periodeTriwulan: getLabQuarter(bulan),
    petugasPj: incoming.petugasPj || user.namaLengkap,
    timestampKonfirmasi: new Date().toISOString(),
  };
  const idx = lab.shiftSensus.findIndex((s) => s.tanggal === entry.tanggal && s.sif === entry.sif);
  if (idx >= 0) lab.shiftSensus[idx] = entry;
  else lab.shiftSensus.unshift(entry);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('lab:updated', { action: 'shift_saved' }, 'ALL');
  res.json({ shift: entry, shiftSensus: lab.shiftSensus });
});

app.post('/api/lab/pmi-qc', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Akses input PMI/QC ditolak.' });
    return;
  }
  const lab = ensureLabState();
  const targets = extractLabTargets(lab.referensi);
  const incoming = req.body as LabPmiQcLog;
  const tgl = incoming.tanggal || getLabWibToday();
  const [yStr, mStr] = tgl.split('-');
  const tahun = Number(yStr) || new Date().getFullYear();
  const bulan = Math.min(12, Math.max(1, Number(mStr) || 1));
  const suhuKulkas = Number(incoming.suhuKulkasReagenC) || 0;
  const suhuOk = suhuKulkas >= targets.suhuKulkasMin && suhuKulkas <= targets.suhuKulkasMax;
  const allQcOk =
    incoming.qcHematologi === 'In-Control (OK)' &&
    incoming.qcKimiaKlinik === 'In-Control (OK)' &&
    incoming.qcUrinalisa === 'In-Control (OK)' &&
    incoming.qcImunoserologi === 'In-Control (OK)';
  const entry: LabPmiQcLog = {
    ...incoming,
    idLog: incoming.idLog || `PMI-${Date.now()}`,
    tanggal: tgl,
    tahun,
    periodeBulan: bulan,
    periodeTriwulan: getLabQuarter(bulan),
    suhuKulkasReagenC: suhuKulkas,
    statusSuhuReagen: suhuOk ? 'Sesuai Standar (2-8°C)' : 'Di Luar Standar',
    statusPmiHarian: allQcOk && suhuOk ? 'Patuh' : 'Perlu Evaluasi',
    petugasInput: incoming.petugasInput || user.namaLengkap,
  };
  lab.pmiQcLogs.unshift(entry);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('lab:updated', { action: 'pmi_saved' }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'lab_synced' }, 'ALL');
  res.json({ log: entry, pmiQcLogs: lab.pmiQcLogs });
});

app.post('/api/lab/sdm-kendala', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Akses tambah log SDM/Kendala ditolak.' });
    return;
  }
  const lab = ensureLabState();
  const incoming = req.body as LabSdmKendalaLog;
  const entry: LabSdmKendalaLog = {
    ...incoming,
    idRecord: incoming.idRecord || `SDM-KDL-${Date.now()}`,
    pembuat: incoming.pembuat || user.namaLengkap,
    timestamp: new Date().toISOString(),
  };
  const idx = lab.sdmKendala.findIndex((r) => r.idRecord === entry.idRecord);
  if (idx >= 0) lab.sdmKendala[idx] = entry;
  else lab.sdmKendala.unshift(entry);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('lab:updated', { action: 'sdm_saved' }, 'ALL');
  res.json({ sdmKendala: lab.sdmKendala });
});

app.delete('/api/lab/sdm-kendala/:id', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Akses hapus log SDM/Kendala ditolak.' });
    return;
  }
  const lab = ensureLabState();
  lab.sdmKendala = lab.sdmKendala.filter((r) => r.idRecord !== req.params.id);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('lab:updated', { action: 'sdm_deleted' }, 'ALL');
  res.json({ sdmKendala: lab.sdmKendala });
});

app.post('/api/lab/master/tests', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageLabMaster(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Ka. Unit LAB yang dapat mengubah master pemeriksaan.' });
    return;
  }
  const lab = ensureLabState();
  const item = req.body as LabTestMaster;
  if (!item.kodeTest?.trim() || !item.namaPemeriksaan?.trim()) {
    res.status(400).json({ error: 'Kode dan nama pemeriksaan wajib diisi.' });
    return;
  }
  const idx = lab.masterTests.findIndex((t) => t.kodeTest === item.kodeTest);
  if (idx >= 0) lab.masterTests[idx] = item;
  else lab.masterTests.unshift(item);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('lab:updated', { action: 'master_tests_saved' }, 'ALL');
  res.json({ masterTests: lab.masterTests });
});

app.delete('/api/lab/master/tests/:kode', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageLabMaster(user)) {
    res.status(403).json({ error: 'Akses hapus master pemeriksaan ditolak.' });
    return;
  }
  const lab = ensureLabState();
  lab.masterTests = lab.masterTests.filter((t) => t.kodeTest !== req.params.kode);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('lab:updated', { action: 'master_tests_deleted' }, 'ALL');
  res.json({ masterTests: lab.masterTests });
});

app.post('/api/lab/master/referensi', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageLabMaster(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Ka. Unit LAB yang dapat mengubah master referensi.' });
    return;
  }
  const lab = ensureLabState();
  const incoming = req.body as LabRefItem;
  if (!incoming.nilai?.trim()) {
    res.status(400).json({ error: 'Nilai referensi wajib diisi.' });
    return;
  }
  const entry: LabRefItem = {
    ...incoming,
    id: incoming.id || `ref-lab-${Date.now()}`,
    kode: incoming.kode || `REF-${String(Date.now()).slice(-4)}`,
  };
  const idx = lab.referensi.findIndex((r) => r.id === entry.id);
  if (idx >= 0) lab.referensi[idx] = entry;
  else lab.referensi.push(entry);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('lab:updated', { action: 'master_ref_saved' }, 'ALL');
  res.json({ referensi: lab.referensi });
});

app.delete('/api/lab/master/referensi/:id', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageLabMaster(user)) {
    res.status(403).json({ error: 'Akses hapus referensi ditolak.' });
    return;
  }
  const lab = ensureLabState();
  lab.referensi = lab.referensi.filter((r) => r.id !== req.params.id);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  broadcastEvent('lab:updated', { action: 'master_ref_deleted' }, 'ALL');
  res.json({ referensi: lab.referensi });
});

// Sinkronisasi manual katalog 253 pemeriksaan resmi Perda Kab. Karawang No. 6 Tahun 2025
app.post('/api/lab/master/sync-perda', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManageLabMaster(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Ka. Unit LAB yang dapat menyinkronkan Master Perda 6/2025.' });
    return;
  }
  const lab = ensureLabState();
  lab.masterTests = structuredClone(LAB_MASTER_PERDA_253);
  lab.masterVersion = LAB_MASTER_PERDA_VERSION;
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'UPDATE', 'lab_master_tests', LAB_MASTER_PERDA_VERSION, 'LAB', `Sinkronisasi katalog ${LAB_MASTER_PERDA_253.length} pemeriksaan Perda Kab. Karawang No. 6/2025`, null, { count: LAB_MASTER_PERDA_253.length });
  broadcastEvent('lab:updated', { action: 'master_perda_synced' }, 'ALL');
  res.json({ masterTests: lab.masterTests, masterVersion: lab.masterVersion, count: lab.masterTests.length });
});

// Rujukan Lab Keluar (Format 16 Kolom RSUD Rengasdengklok)
app.post('/api/lab/rujukan-keluar', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Anda hanya memiliki akses lihat pada modul Laboratorium.' });
    return;
  }
  const lab = ensureLabState();
  if (!Array.isArray(lab.rujukanKeluar)) lab.rujukanKeluar = [];
  const p = (req.body || {}) as Partial<LabRujukanKeluar>;
  const namaPasien = String(p.namaPasien || '').trim();
  const noRm = String(p.noRm || '').trim();
  const namaPemeriksaan = String(p.namaPemeriksaan || '').trim();
  const tempatRujukan = String(p.tempatRujukan || '').trim();
  if (!namaPasien || !noRm || !namaPemeriksaan || !tempatRujukan) {
    res.status(400).json({ error: 'Nama Pasien, No. RM, Nama Pemeriksaan, dan Tempat Rujukan wajib diisi.' });
    return;
  }
  const tgl = String(p.tanggal || '').match(/^\d{4}-\d{2}-\d{2}$/) ? String(p.tanggal) : getLabWibToday();
  const [yStr, mStr] = tgl.split('-');
  const tahun = Number(yStr) || new Date().getFullYear();
  const periodeBulan = Math.min(12, Math.max(1, Number(mStr) || 1));
  const tglLahir = String(p.tglLahir || '').match(/^\d{4}-\d{2}-\d{2}$/) ? String(p.tglLahir) : '';
  const ageInfo = tglLahir ? hitungUsiaDanKategori(tglLahir, tgl) : null;
  const jamPengambilan = normalizeTime24(String(p.jamPengambilan || '')) || '08:00:00';
  const jamSelesai = normalizeTime24(String(p.jamSelesai || ''));
  const durasiMenit = jamSelesai ? hitungDurasiMenitLintasMalam(jamPengambilan, jamSelesai) : null;
  const durasiText = durasiMenit !== null ? formatDurasiText(durasiMenit) : 'Menunggu Hasil';
  let hasil = String(p.hasil || '').trim();
  const statusHasil: 'Menunggu Hasil' | 'Selesai' =
    p.statusHasil === 'Selesai' || p.statusHasil === 'Menunggu Hasil'
      ? p.statusHasil
      : jamSelesai || (hasil && !hasil.toLowerCase().includes('menunggu'))
        ? 'Selesai'
        : 'Menunggu Hasil';
  if (!hasil && statusHasil === 'Menunggu Hasil') hasil = 'Menunggu hasil dari lab rujukan';

  const nowIso = new Date().toISOString();
  const existingIdx = p.idRujukan
    ? lab.rujukanKeluar.findIndex((r) => r.idRujukan === p.idRujukan)
    : -1;
  const entry: LabRujukanKeluar = {
    idRujukan:
      existingIdx >= 0
        ? lab.rujukanKeluar[existingIdx].idRujukan
        : String(p.idRujukan || '').trim() || `RUJ-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
    timestampInput: existingIdx >= 0 ? lab.rujukanKeluar[existingIdx].timestampInput : nowIso,
    tanggal: tgl,
    periodeBulan,
    tahun,
    namaPasien,
    noRm,
    tglLahir,
    usia: ageInfo ? ageInfo.usiaThn : '',
    kategoriUsia: ageInfo ? ageInfo.kategoriUsia : '',
    namaPemeriksaan,
    jamPengambilan,
    jamSelesai,
    durasiMenit,
    durasiText,
    dokterPengirim: String(p.dokterPengirim || '').trim(),
    asalRuangan: String(p.asalRuangan || '').trim(),
    validator: String(p.validator || '').trim(),
    tempatRujukan,
    hasil,
    statusHasil,
    petugasInput: existingIdx >= 0 ? lab.rujukanKeluar[existingIdx].petugasInput : user.namaLengkap,
  };
  if (existingIdx >= 0) lab.rujukanKeluar[existingIdx] = entry;
  else lab.rujukanKeluar.unshift(entry);
  lab.updatedAt = nowIso;
  saveState(state);
  pushAudit(user, existingIdx >= 0 ? 'UPDATE' : 'INSERT', 'lab_rujukan_keluar', entry.idRujukan, 'LAB', `${existingIdx >= 0 ? 'Update' : 'Catat'} rujukan lab keluar ${entry.tempatRujukan} (${entry.statusHasil})`, null, { statusHasil: entry.statusHasil });
  broadcastEvent('lab:updated', { action: 'rujukan_saved', id: entry.idRujukan }, 'ALL');
  res.json({ item: entry, rujukanKeluar: lab.rujukanKeluar });
});

app.delete('/api/lab/rujukan-keluar/:id', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteLabOperation(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Ka. Unit LAB yang dapat menghapus data rujukan keluar.' });
    return;
  }
  const lab = ensureLabState();
  lab.rujukanKeluar = (lab.rujukanKeluar || []).filter((r) => r.idRujukan !== req.params.id);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'DELETE', 'lab_rujukan_keluar', req.params.id, 'LAB', `Hapus rujukan lab keluar ${req.params.id}`, null, null);
  broadcastEvent('lab:updated', { action: 'rujukan_deleted' }, 'ALL');
  res.json({ rujukanKeluar: lab.rujukanKeluar });
});

// Audit Kepatuhan SKP Per Petugas Lab (Form PMKP RSUD)
app.post('/api/lab/audit-skp', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Anda hanya memiliki akses lihat pada modul Laboratorium.' });
    return;
  }
  const lab = ensureLabState();
  if (!Array.isArray(lab.auditSkp)) lab.auditSkp = [];
  const p = (req.body || {}) as Partial<LabAuditSkpPetugas>;
  const validJenis: LabAuditSkpJenis[] = ['SKP 1', 'SKP 3', 'SKP 5', 'SKP 6'];
  const jenisRaw = String(p.jenisSkp || 'SKP 1').trim().toUpperCase() as LabAuditSkpJenis;
  if (!validJenis.includes(jenisRaw)) {
    res.status(400).json({ error: 'Jenis SKP tidak valid (pilih SKP 1, SKP 3, SKP 5, atau SKP 6; SKP 2 otomatis dari TBAK).' });
    return;
  }
  const namaPetugas = String(p.namaPetugas || '').trim();
  const momenObservasi = String(p.momenObservasi || '').trim();
  if (!namaPetugas || !momenObservasi) {
    res.status(400).json({ error: 'Nama Petugas yang diaudit dan Momen Observasi wajib diisi.' });
    return;
  }
  const tanggalObservasi = String(p.tanggalObservasi || '').match(/^\d{4}-\d{2}-\d{2}$/) ? String(p.tanggalObservasi) : getLabWibToday();
  const [yStr, mStr] = tanggalObservasi.split('-');
  const tahun = Number(yStr) || new Date().getFullYear();
  const periodeBulan = Math.min(12, Math.max(1, Number(mStr) || 1));
  const jamObservasi = normalizeTime24(String(p.jamObservasi || '')) || '08:00:00';

  let tanyaNama: 'Ya' | 'Tidak' | '' = '';
  let tanyaTglLahir: 'Ya' | 'Tidak' | '' = '';
  let caraVerbal: 'Ya' | 'Tidak' | '' = '';
  let caraVisual: 'Ya' | 'Tidak' | '' = '';
  let metodeTindakan = String(p.metodeTindakan || '').trim();
  let statusKepatuhan: 'Patuh' | 'Tidak Patuh' = p.statusKepatuhan === 'Tidak Patuh' ? 'Tidak Patuh' : 'Patuh';

  if (jenisRaw === 'SKP 1') {
    tanyaNama = p.tanyaNama === 'Tidak' ? 'Tidak' : 'Ya';
    tanyaTglLahir = p.tanyaTglLahir === 'Tidak' ? 'Tidak' : 'Ya';
    caraVerbal = p.caraVerbal === 'Tidak' ? 'Tidak' : 'Ya';
    caraVisual = p.caraVisual === 'Tidak' ? 'Tidak' : 'Ya';
    if (caraVerbal === 'Ya' && caraVisual === 'Ya') metodeTindakan = 'Verbal & Visual';
    else if (caraVerbal === 'Ya') metodeTindakan = 'Verbal';
    else if (caraVisual === 'Ya') metodeTindakan = 'Visual';
    else metodeTindakan = 'Tidak Dilakukan';
    statusKepatuhan =
      tanyaNama === 'Ya' && tanyaTglLahir === 'Ya' && caraVerbal === 'Ya' && caraVisual === 'Ya'
        ? 'Patuh'
        : 'Tidak Patuh';
  }

  const entry: LabAuditSkpPetugas = {
    idAudit: `SKP-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
    timestampInput: new Date().toISOString(),
    tanggalObservasi,
    jamObservasi,
    periodeBulan,
    tahun,
    jenisSkp: jenisRaw,
    namaPetugas,
    profesiPetugas: String(p.profesiPetugas || 'Analis Lab (ATLM)').trim(),
    unitRuangan: String(p.unitRuangan || 'Laboratorium').trim(),
    noRmPasien: String(p.noRmPasien || '').trim(),
    namaPasien: String(p.namaPasien || '').trim(),
    momenObservasi,
    tanyaNama,
    tanyaTglLahir,
    caraVerbal,
    caraVisual,
    metodeTindakan,
    statusKepatuhan,
    keteranganTambahan: String(p.keteranganTambahan || '').trim(),
    auditor: user.namaLengkap,
  };
  lab.auditSkp.unshift(entry);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'INSERT', 'lab_audit_skp', entry.idAudit, 'LAB', `Audit ${entry.jenisSkp} petugas ${entry.namaPetugas} (${entry.statusKepatuhan})`, null, { status: entry.statusKepatuhan });
  broadcastEvent('lab:updated', { action: 'audit_skp_saved', id: entry.idAudit }, 'ALL');
  res.json({ item: entry, auditSkp: lab.auditSkp });
});

app.delete('/api/lab/audit-skp/:id', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeleteLabOperation(user)) {
    res.status(403).json({ error: 'Hanya Admin, Ka. Instalasi, atau Ka. Unit LAB yang dapat menghapus data audit SKP.' });
    return;
  }
  const lab = ensureLabState();
  lab.auditSkp = (lab.auditSkp || []).filter((a) => a.idAudit !== req.params.id);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'DELETE', 'lab_audit_skp', req.params.id, 'LAB', `Hapus audit SKP ${req.params.id}`, null, null);
  broadcastEvent('lab:updated', { action: 'audit_skp_deleted' }, 'ALL');
  res.json({ auditSkp: lab.auditSkp });
});

app.put('/api/lab/signatories', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const lab = ensureLabState();
  lab.signatories = { ...lab.signatories, ...(req.body as Partial<LabSignatories>) };
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  res.json({ signatories: lab.signatories });
});

app.post('/api/lab/reports/log', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  const lab = ensureLabState();
  const entry: LabReportLog = {
    id: `RPT-LAB-${Date.now()}`,
    timestamp: new Date().toISOString(),
    jenis: (req.body?.jenis as LabReportLog['jenis']) || 'PDF_A4',
    periodeLabel: String(req.body?.periodeLabel || '-'),
    pembuat: user.namaLengkap,
    catatan: String(req.body?.catatan || ''),
  };
  lab.reportLogs.unshift(entry);
  lab.reportLogs = lab.reportLogs.slice(0, 60);
  lab.updatedAt = new Date().toISOString();
  saveState(state);
  res.json({ reportLogs: lab.reportLogs });
});

// Separate NUHA Import Archive Endpoints
app.post('/api/lab/nuha/import', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mengimpor arsip NUHA.' });
    return;
  }
  const nuha = ensureLabNuhaState();
  const tipeImport = (req.body?.tipeImport as NuhaImportBatch['tipeImport']) || 'FILE1_MASTER';
  const fileName = String(req.body?.fileName || 'upload.xlsx');
  const periodeLabel = String(req.body?.periodeLabel || getLabWibToday().slice(0, 7));
  const modeDuplikat = String(req.body?.modeDuplikat || 'SKIP');
  const batchId =
    String(req.body?.batchId || '') ||
    `${tipeImport === 'FILE1_MASTER' ? 'IMP-F1' : 'IMP-F3'}-${Date.now()}`;

  let inserted = 0;
  let skipped = 0;
  if (tipeImport === 'FILE1_MASTER') {
    const rows = (req.body?.rows as NuhaMasterRow[]) || [];
    const existingKeys = new Set(nuha.masterRows.map((r) => r.rowKey));
    const fresh: NuhaMasterRow[] = [];
    for (const r of rows) {
      if (modeDuplikat === 'SKIP' && existingKeys.has(r.rowKey)) {
        skipped += 1;
        continue;
      }
      existingKeys.add(r.rowKey);
      fresh.push({ ...r, batchId });
      inserted += 1;
    }
    nuha.masterRows = [...fresh, ...nuha.masterRows];
  } else {
    const rows = (req.body?.rows as NuhaRikjangRow[]) || [];
    const existingKeys = new Set(nuha.rikjangRows.map((r) => r.rowKey));
    const fresh: NuhaRikjangRow[] = [];
    for (const r of rows) {
      if (modeDuplikat === 'SKIP' && existingKeys.has(r.rowKey)) {
        skipped += 1;
        continue;
      }
      existingKeys.add(r.rowKey);
      fresh.push({ ...r, batchId });
      inserted += 1;
    }
    nuha.rikjangRows = [...fresh, ...nuha.rikjangRows];
  }
  const batch: NuhaImportBatch = {
    batchId,
    timestamp: new Date().toISOString(),
    tipeImport,
    fileName,
    periodeLabel,
    uploader: user.namaLengkap,
    totalRows: inserted + skipped,
    insertedRows: inserted,
    skippedRows: skipped,
    status: 'SELESAI',
  };
  nuha.batches.unshift(batch);
  nuha.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'INSERT', 'lab_nuha_import', batchId, 'LAB', `Import NUHA ${tipeImport}: ${inserted} masuk, ${skipped} dilewati`, null, { fileName });
  broadcastEvent('lab:updated', { action: 'nuha_imported', batchId }, 'ALL');
  res.json({ batch, nuha });
});

app.post('/api/lab/nuha/batches/:batchId/rollback', requireAuth, requireLabAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canWriteLabOperations(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin rollback batch NUHA.' });
    return;
  }
  const nuha = ensureLabNuhaState();
  const batchId = req.params.batchId;
  const target = nuha.batches.find((b) => b.batchId === batchId);
  if (!target) {
    res.status(404).json({ error: 'Batch import NUHA tidak ditemukan.' });
    return;
  }
  nuha.masterRows = nuha.masterRows.filter((r) => r.batchId !== batchId);
  nuha.rikjangRows = nuha.rikjangRows.filter((r) => r.batchId !== batchId);
  nuha.batches = nuha.batches.map((b) => (b.batchId === batchId ? { ...b, status: 'ROLLED_BACK' } : b));
  nuha.updatedAt = new Date().toISOString();
  saveState(state);
  pushAudit(user, 'DELETE', 'lab_nuha_rollback', batchId, 'LAB', `Rollback batch NUHA ${batchId}`, null, null);
  broadcastEvent('lab:updated', { action: 'nuha_rolled_back', batchId }, 'ALL');
  res.json({ ok: true, nuha });
});

// ===================== SIM-PONEK & VK (MODUL MANDIRI) =====================
function ensurePonekState(): PonekStateBundle {
  if (!state.ponek || hasLegacyPonekVkBeds(state.ponek)) {
    state.ponek = createInitialPonekSeed();
    if (state.igd && Array.isArray(state.igd.patients)) {
      ensureStandardPonekBedsInIgd(state.igd.beds);
      state.igd.patients = state.igd.patients.filter((p) => p.zone !== 'PONEK');
    }
    saveState(state);
  }
  if (!Array.isArray(state.ponek.asuhanKebidanan)) {
    state.ponek.asuhanKebidanan = createInitialPonekSeed().asuhanKebidanan || [];
    saveState(state);
  }
  if (!state.ponek.kinerjaTargets || typeof state.ponek.kinerjaTargets !== 'object') {
    state.ponek.kinerjaTargets = {};
  }
  reconcileIgdPonekSafe();
  return state.ponek;
}

function requirePonekAccess(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!canAccessPonekModule(req.user)) {
    res.status(403).json({ error: 'Anda tidak memiliki hak akses ke modul PONEK & VK.' });
    return;
  }
  next();
}

function setPonekBedStatus(pState: PonekStateBundle, idBed: string, status: PonekBedStatus, idTrx: string | null, catatan?: string) {
  const b = pState.beds.find((x) => x.idBed === idBed);
  if (!b) return;
  b.statusBed = status;
  if (idTrx !== null) b.idTransaksiAktif = idTrx;
  if (typeof catatan === 'string' && catatan.trim() !== '') b.catatanBed = catatan.trim();
}

// Public Zero-PII TV endpoint (NO name, NO RM, NO NIK)
app.get('/api/public/ponek-tv', (_req, res) => {
  const pState = ensurePonekState();
  res.json(computePonekPublicTvPayload(pState, getPonekWibToday()));
});

app.get('/api/ponek/bootstrap', requireAuth, requirePonekAccess, (_req, res) => {
  const pState = ensurePonekState();
  res.json({ ...pState, todayWib: getPonekWibToday() });
});

app.post('/api/ponek/beds/status', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditPonekOperational(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mengubah status bed PONEK/VK.' });
    return;
  }
  const pState = ensurePonekState();
  const b = (req.body || {}) as Record<string, unknown>;
  const idBed = String(b.idBed || '').trim();
  const statusBed = String(b.statusBed || 'READY') as PonekBedStatus;
  if (!pState.beds.some((x) => x.idBed === idBed)) {
    res.status(404).json({ error: 'Bed tidak ditemukan.' });
    return;
  }
  const idTrx = statusBed === 'READY' || statusBed === 'CLEANING' || statusBed === 'MAINTENANCE' ? '' : null;
  setPonekBedStatus(pState, idBed, statusBed, idTrx, typeof b.catatanBed === 'string' ? b.catatanBed : undefined);
  saveState(state);
  pushAudit(user, 'UPDATE', 'ponek_beds', idBed, 'VK', `Ubah status bed ${idBed} -> ${statusBed}`, null, { statusBed });
  broadcastEvent('ponek:updated', { action: 'bed_status', idBed }, 'ALL');
  res.json({ success: true, message: `Status bed ${idBed} diubah menjadi ${statusBed}.` });
});

app.post('/api/ponek/beds/cleanup', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditPonekOperational(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin membersihkan status bed.' });
    return;
  }
  const pState = ensurePonekState();
  const activePonekIds = new Set(pState.ponekTrx.filter((p) => p.statusKunjungan === 'OBSERVASI').map((p) => p.idPonek));
  const activeVkSet = new Set<string>(getVkActiveStatuses());
  const activeVkIds = new Set(pState.vkTrx.filter((v) => activeVkSet.has(v.statusVk)).map((v) => v.idVk));
  let freed = 0;
  for (const bed of pState.beds) {
    if (bed.statusBed === 'OCCUPIED' && bed.idTransaksiAktif) {
      const alive = bed.subUnit === 'IGD_PONEK' ? activePonekIds.has(bed.idTransaksiAktif) : activeVkIds.has(bed.idTransaksiAktif);
      if (!alive) {
        bed.statusBed = 'READY';
        bed.idTransaksiAktif = '';
        freed += 1;
      }
    }
  }
  if (state.igd) {
    reconcilePonekAndIgdStates(state.igd, pState);
  }
  saveState(state);
  if (freed > 0) {
    broadcastEvent('ponek:updated', { action: 'bed_cleanup', freed }, 'ALL');
    broadcastEvent('igd:updated', { action: 'ponek_bed_cleanup', freed }, 'IGD');
  }
  res.json({
    success: true,
    freed,
    message: freed > 0 ? `${freed} bed orphan berhasil dikembalikan ke Siap Pakai & disinkronkan ke IGD.` : 'Seluruh status bed sudah sinkron.',
  });
});

app.post('/api/ponek/patients', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditPonekOperational(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mencatat pasien IGD PONEK.' });
    return;
  }
  const pState = ensurePonekState();
  const b = (req.body || {}) as Record<string, unknown>;
  const namaPasien = String(b.namaPasien || '').trim();
  const noRm = String(b.noRm || '').trim();
  if (!namaPasien || !noRm) {
    res.status(400).json({ error: 'No. RM dan Nama Pasien wajib diisi.' });
    return;
  }
  const tglDatang = String(b.tglDatang || getPonekWibToday()).slice(0, 10);
  const pInfo = getPonekPeriodeInfo(tglDatang);
  const idPonek = String(b.idPonek || '').trim() || generatePonekSeqId(pState.ponekTrx.map((x) => x.idPonek), 'PNK', pInfo.tahun);
  const existingIdx = pState.ponekTrx.findIndex((x) => x.idPonek === idPonek);
  const oldBed = existingIdx >= 0 ? pState.ponekTrx[existingIdx].kodeBedPonek : '';
  const derived = recomputePonekDerived({
    tglDatang,
    tanggalLahir: String(b.tanggalLahir || ''),
    usiaThn: Number(b.usiaThn || 0),
    jamDatang: String(b.jamDatang || ''),
    jamDilayani: String(b.jamDilayani || ''),
    indikasiScCitoKat1: b.indikasiScCitoKat1 === 'Ya' ? 'Ya' : 'Tidak',
    jamKeputusanScT1: String(b.jamKeputusanScT1 || ''),
    jamInsisiIbsT2: String(b.jamInsisiIbsT2 || ''),
  });
  const kasusPeb: 'Ya' | 'Tidak' = b.kasusPebEklamsia === 'Ya' ? 'Ya' : 'Tidak';
  const rec: PonekTrxRecord = {
    idPonek,
    timestampInput: String(b.timestampInput || new Date().toISOString().replace('T', ' ').slice(0, 19)),
    tglDatang,
    periodeBulan: pInfo.periodeBulan,
    periodeTriwulan: pInfo.periodeTriwulan,
    tahun: pInfo.tahun,
    sif: String(b.sif || 'SIF 1 Pagi') as PonekTrxRecord['sif'],
    petugasInput: user.namaLengkap,
    kodeBedPonek: String(b.kodeBedPonek || ''),
    statusKunjungan: String(b.statusKunjungan || 'OBSERVASI') as PonekTrxRecord['statusKunjungan'],
    noRm,
    namaPasien,
    nik: String(b.nik || '').trim(),
    tanggalLahir: String(b.tanggalLahir || ''),
    usiaThn: derived.usiaThn,
    kategoriUsia: derived.kategoriUsia,
    alamatKecamatan: String(b.alamatKecamatan || ''),
    jenisJaminan: String(b.jenisJaminan || 'BPJS Kesehatan'),
    asalRujukan: String(b.asalRujukan || 'Datang Sendiri'),
    namaFaskesPerujuk: String(b.namaFaskesPerujuk || 'Datang Sendiri (Non-Rujukan)'),
    kategoriKasus: String(b.kategoriKasus || 'Obstetri / Hamil-Bersalin'),
    statusGpa: String(b.statusGpa || ''),
    usiaKehamilanMgg: b.usiaKehamilanMgg === '' ? '' : Number(b.usiaKehamilanMgg || 0),
    triasePonek: String(b.triasePonek || 'KUNING - Emergensi'),
    jamDatang: String(b.jamDatang || ''),
    jamDilayani: String(b.jamDilayani || ''),
    responseTimeMenit: derived.responseTimeMenit,
    statusResponse5Mnt: derived.statusResponse5Mnt,
    dokterJagaIgd: String(b.dokterJagaIgd || ''),
    dpjpObgyn: String(b.dpjpObgyn || ''),
    kodeIcd10: String(b.kodeIcd10 || ''),
    diagnosisPonek: String(b.diagnosisPonek || ''),
    kasusPebEklamsia: kasusPeb,
    penangananPebSesuaiSpo: kasusPeb === 'Ya' ? String(b.penangananPebSesuaiSpo || 'Ya - MgSO4 & Protokol Lengkap') : 'N/A',
    kasusPerdarahanMaternal: String(b.kasusPerdarahanMaternal || 'Tidak'),
    kasusSepsisMaternal: b.kasusSepsisMaternal === 'Ya' ? 'Ya' : 'Tidak',
    indikasiScCitoKat1: b.indikasiScCitoKat1 === 'Ya' ? 'Ya' : 'Tidak',
    jamKeputusanScT1: String(b.jamKeputusanScT1 || ''),
    jamInsisiIbsT2: String(b.jamInsisiIbsT2 || ''),
    durasiTanggapScMenit: derived.durasiTanggapScMenit,
    statusSc30Mnt: derived.statusSc30Mnt,
    disposisiAkhir: String(b.disposisiAkhir || 'Observasi PONEK'),
    idVkTerkait: String(b.idVkTerkait || ''),
    catatanStabilisasi: String(b.catatanStabilisasi || ''),
  };
  if (existingIdx >= 0) {
    rec.linkedIgdId = pState.ponekTrx[existingIdx].linkedIgdId || rec.linkedIgdId;
    pState.ponekTrx[existingIdx] = rec;
    if (oldBed && oldBed !== rec.kodeBedPonek) setPonekBedStatus(pState, oldBed, 'CLEANING', '');
  } else {
    pState.ponekTrx.unshift(rec);
  }
  if (rec.kodeBedPonek) {
    setPonekBedStatus(pState, rec.kodeBedPonek, rec.statusKunjungan === 'OBSERVASI' ? 'OCCUPIED' : 'CLEANING', rec.statusKunjungan === 'OBSERVASI' ? rec.idPonek : '');
  }
  const igdStateForSync = ensureIgdState();
  const syncedToIgd = syncPonekRecordToIgd(rec, igdStateForSync);
  saveState(state);
  pushAudit(user, existingIdx >= 0 ? 'UPDATE' : 'INSERT', 'ponek_trx', rec.idPonek, 'VK', `${existingIdx >= 0 ? 'Memperbarui' : 'Mencatat'} pasien PONEK ${rec.noRm}`, null, { kodeBedPonek: rec.kodeBedPonek, triasePonek: rec.triasePonek });
  broadcastEvent('ponek:updated', { action: 'patient_saved', id: rec.idPonek }, 'ALL');
  if (syncedToIgd.synced) {
    broadcastEvent('igd:updated', { action: 'synced_from_ponek', id: syncedToIgd.igdId }, 'IGD');
  }
  broadcastEvent('pmkp:updated', { action: 'ponek_sync', id: rec.idPonek }, 'ALL');
  res.json({
    success: true,
    record: rec,
    message: syncedToIgd.synced
      ? `Data IGD PONEK (${rec.idPonek}) tersimpan & otomatis tersinkron ke modul IGD.`
      : `Data IGD PONEK (${rec.idPonek}) tersimpan.`,
  });
});

app.post('/api/ponek/transfer-vk', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditPonekOperational(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mentransfer pasien ke VK.' });
    return;
  }
  const pState = ensurePonekState();
  const b = (req.body || {}) as Record<string, unknown>;
  const idPonek = String(b.idPonek || '').trim();
  const targetIdBedVk = String(b.targetIdBedVk || '').trim();
  const catatanTransfer = String(b.catatanTransfer || '').trim();
  const src = pState.ponekTrx.find((p) => p.idPonek === idPonek);
  if (!src) {
    res.status(404).json({ error: `Pasien PONEK ${idPonek} tidak ditemukan.` });
    return;
  }
  const targetBed = pState.beds.find((x) => x.idBed === targetIdBedVk && x.subUnit === 'VK_BERSALIN');
  if (!targetBed) {
    res.status(404).json({ error: 'Bed VK tujuan tidak ditemukan.' });
    return;
  }
  if (targetBed.statusBed !== 'READY') {
    res.status(409).json({ error: `Bed ${targetIdBedVk} sedang ${targetBed.statusBed}. Pilih bed Siap.` });
    return;
  }
  const pInfo = getPonekPeriodeInfo(getPonekWibToday());
  const idVk = generatePonekSeqId(pState.vkTrx.map((v) => v.idVk), 'VK', pInfo.tahun);
  const vkRec: VkTrxRecord = {
    idVk,
    idPonekAsal: src.idPonek,
    timestampInput: new Date().toISOString().replace('T', ' ').slice(0, 19),
    tglMasukVk: pInfo.tanggal,
    periodeBulan: pInfo.periodeBulan,
    periodeTriwulan: pInfo.periodeTriwulan,
    tahun: pInfo.tahun,
    sifPersalinan: src.sif,
    petugasInput: user.namaLengkap,
    kodeBedVk: targetIdBedVk,
    statusVk: 'KALA_I',
    noRmIbu: src.noRm,
    namaIbu: src.namaPasien,
    nikIbu: src.nik,
    tanggalLahirIbu: src.tanggalLahir,
    usiaIbuThn: src.usiaThn,
    jenisJaminan: src.jenisJaminan,
    asalRujukan: src.asalRujukan,
    namaFaskesPerujuk: src.namaFaskesPerujuk,
    statusGpa: src.statusGpa,
    usiaKehamilanMgg: src.usiaKehamilanMgg,
    dpjpObgyn: src.dpjpObgyn,
    bidanPenolongUtama: user.namaLengkap,
    bidanAsisten: '',
    dokterAnakStandby: '',
    kodeIcd10: src.kodeIcd10,
    diagnosisPersalinan: src.diagnosisPonek,
    jenisTindakanPersalinan: 'Observasi Inpartu / Belum Bersalin',
    tglJamLahir: '',
    pemantauanPartograf: 'Lengkap',
    manajemenAktifKala3: 'N/A',
    pengawasanKala4_2Jam: 'N/A',
    penangananPebEklamsiaVk: src.kasusPebEklamsia === 'Ya' ? 'Sesuai SPO' : 'N/A',
    kejadianPerdarahanHpp: 'Tidak',
    kejadianSepsisIbu: src.kasusSepsisMaternal === 'Ya' ? 'Ya' : 'Tidak',
    kondisiAkhirIbu: 'Hidup - Stabil',
    pelayananKbPascaSalin: 'Tidak',
    jumlahBayiLahir: 0,
    jenisKelaminBayi: '',
    beratLahirGram: '',
    kategoriBbl: '',
    panjangBadanCm: '',
    apgar15: '',
    kondisiLahirBayi: '',
    pelaksanaanImd1Jam: 'N/A',
    tujuanRawatIbu: '',
    tujuanRawatBayi: '',
    catatanPersalinan: `[Transfer 1-Klik dari ${src.idPonek}] ${catatanTransfer || src.catatanStabilisasi}`,
  };
  pState.vkTrx.unshift(vkRec);
  src.statusKunjungan = 'SELESAI_TRANSFER_VK';
  src.disposisiAkhir = 'Transfer ke Kamar Bersalin (VK)';
  src.idVkTerkait = idVk;
  if (src.kodeBedPonek) setPonekBedStatus(pState, src.kodeBedPonek, 'CLEANING', '');
  setPonekBedStatus(pState, targetIdBedVk, 'OCCUPIED', idVk, 'Transfer dari PONEK');
  const igdStateForTransfer = ensureIgdState();
  const transferSynced = syncPonekRecordToIgd(src, igdStateForTransfer);
  saveState(state);
  pushAudit(user, 'UPDATE', 'ponek_transfer_vk', idVk, 'VK', `Transfer 1-Klik ${src.idPonek} -> ${idVk} (${targetIdBedVk})`, null, { idPonek, idVk, targetIdBedVk });
  broadcastEvent('ponek:updated', { action: 'transfer_vk', idPonek, idVk }, 'ALL');
  if (transferSynced.synced) {
    broadcastEvent('igd:updated', { action: 'ponek_transferred_vk', id: transferSynced.igdId }, 'IGD');
  }
  broadcastEvent('pmkp:updated', { action: 'ponek_sync', id: idVk }, 'ALL');
  res.json({
    success: true,
    idVk,
    record: vkRec,
    message: `${src.namaPasien} berhasil ditransfer ke ${targetIdBedVk} (${idVk}) & bed ${src.kodeBedPonek || 'PONEK'} otomatis bebas di IGD.`,
  });
});

app.post('/api/ponek/vk', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditPonekOperational(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mencatat persalinan VK.' });
    return;
  }
  const pState = ensurePonekState();
  const b = (req.body || {}) as Record<string, unknown>;
  const namaIbu = String(b.namaIbu || '').trim();
  const noRmIbu = String(b.noRmIbu || '').trim();
  if (!namaIbu || !noRmIbu) {
    res.status(400).json({ error: 'No. RM dan Nama Ibu wajib diisi.' });
    return;
  }
  const tglMasukVk = String(b.tglMasukVk || getPonekWibToday()).slice(0, 10);
  const pInfo = getPonekPeriodeInfo(tglMasukVk);
  const idVk = String(b.idVk || '').trim() || generatePonekSeqId(pState.vkTrx.map((v) => v.idVk), 'VK', pInfo.tahun);
  const existingIdx = pState.vkTrx.findIndex((v) => v.idVk === idVk);
  const oldBed = existingIdx >= 0 ? pState.vkTrx[existingIdx].kodeBedVk : '';
  const berat = b.beratLahirGram === '' || b.beratLahirGram === undefined ? '' : Number(b.beratLahirGram);
  const rec: VkTrxRecord = {
    idVk,
    idPonekAsal: String(b.idPonekAsal || ''),
    timestampInput: String(b.timestampInput || new Date().toISOString().replace('T', ' ').slice(0, 19)),
    tglMasukVk,
    periodeBulan: pInfo.periodeBulan,
    periodeTriwulan: pInfo.periodeTriwulan,
    tahun: pInfo.tahun,
    sifPersalinan: String(b.sifPersalinan || 'SIF 1 Pagi') as VkTrxRecord['sifPersalinan'],
    petugasInput: user.namaLengkap,
    kodeBedVk: String(b.kodeBedVk || ''),
    statusVk: String(b.statusVk || 'KALA_I') as VkTrxRecord['statusVk'],
    noRmIbu,
    namaIbu,
    nikIbu: String(b.nikIbu || '').trim(),
    tanggalLahirIbu: String(b.tanggalLahirIbu || ''),
    usiaIbuThn: Number(b.usiaIbuThn || 0),
    jenisJaminan: String(b.jenisJaminan || 'BPJS Kesehatan'),
    asalRujukan: String(b.asalRujukan || 'Datang Sendiri'),
    namaFaskesPerujuk: String(b.namaFaskesPerujuk || ''),
    statusGpa: String(b.statusGpa || ''),
    usiaKehamilanMgg: b.usiaKehamilanMgg === '' ? '' : Number(b.usiaKehamilanMgg || 0),
    dpjpObgyn: String(b.dpjpObgyn || ''),
    bidanPenolongUtama: String(b.bidanPenolongUtama || user.namaLengkap),
    bidanAsisten: String(b.bidanAsisten || ''),
    dokterAnakStandby: String(b.dokterAnakStandby || ''),
    kodeIcd10: String(b.kodeIcd10 || ''),
    diagnosisPersalinan: String(b.diagnosisPersalinan || ''),
    jenisTindakanPersalinan: String(b.jenisTindakanPersalinan || 'Partus Spontan / Normal'),
    tglJamLahir: String(b.tglJamLahir || ''),
    pemantauanPartograf: String(b.pemantauanPartograf || 'Lengkap') as VkTrxRecord['pemantauanPartograf'],
    manajemenAktifKala3: String(b.manajemenAktifKala3 || 'Ya') as VkTrxRecord['manajemenAktifKala3'],
    pengawasanKala4_2Jam: String(b.pengawasanKala4_2Jam || 'Ya') as VkTrxRecord['pengawasanKala4_2Jam'],
    penangananPebEklamsiaVk: String(b.penangananPebEklamsiaVk || 'N/A') as VkTrxRecord['penangananPebEklamsiaVk'],
    kejadianPerdarahanHpp: b.kejadianPerdarahanHpp === 'Ya' ? 'Ya' : 'Tidak',
    kejadianSepsisIbu: b.kejadianSepsisIbu === 'Ya' ? 'Ya' : 'Tidak',
    kondisiAkhirIbu: String(b.kondisiAkhirIbu || 'Hidup - Stabil'),
    pelayananKbPascaSalin: String(b.pelayananKbPascaSalin || 'Tidak'),
    jumlahBayiLahir: Number(b.jumlahBayiLahir || 0),
    jenisKelaminBayi: String(b.jenisKelaminBayi || ''),
    beratLahirGram: berat,
    kategoriBbl: classifyBbl(berat),
    panjangBadanCm: b.panjangBadanCm === '' || b.panjangBadanCm === undefined ? '' : Number(b.panjangBadanCm),
    apgar15: String(b.apgar15 || ''),
    kondisiLahirBayi: String(b.kondisiLahirBayi || ''),
    pelaksanaanImd1Jam: String(b.pelaksanaanImd1Jam || 'N/A') as VkTrxRecord['pelaksanaanImd1Jam'],
    tujuanRawatIbu: String(b.tujuanRawatIbu || ''),
    tujuanRawatBayi: String(b.tujuanRawatBayi || ''),
    catatanPersalinan: String(b.catatanPersalinan || ''),
  };
  if (existingIdx >= 0) {
    pState.vkTrx[existingIdx] = rec;
    if (oldBed && oldBed !== rec.kodeBedVk) setPonekBedStatus(pState, oldBed, 'CLEANING', '');
  } else {
    pState.vkTrx.unshift(rec);
  }
  const activeSet = new Set<string>(getVkActiveStatuses());
  if (rec.kodeBedVk) {
    setPonekBedStatus(pState, rec.kodeBedVk, activeSet.has(rec.statusVk) ? 'OCCUPIED' : 'CLEANING', activeSet.has(rec.statusVk) ? rec.idVk : '');
  }
  saveState(state);
  pushAudit(user, existingIdx >= 0 ? 'UPDATE' : 'INSERT', 'ponek_vk_trx', rec.idVk, 'VK', `${existingIdx >= 0 ? 'Memperbarui' : 'Mencatat'} persalinan VK ${rec.noRmIbu}`, null, { kodeBedVk: rec.kodeBedVk, statusVk: rec.statusVk });
  broadcastEvent('ponek:updated', { action: 'vk_saved', id: rec.idVk }, 'ALL');
  broadcastEvent('pmkp:updated', { action: 'ponek_sync', id: rec.idVk }, 'ALL');
  res.json({ success: true, record: rec, message: `Data Persalinan VK (${rec.idVk}) tersimpan.` });
});

app.delete('/api/ponek/transaksi/:target/:idRecord', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeletePonek(user)) {
    res.status(403).json({ error: 'Hanya Super Admin / Ka. Instalasi yang dapat menghapus transaksi.' });
    return;
  }
  const pState = ensurePonekState();
  const target = String(req.params.target || '').toUpperCase();
  const idRecord = String(req.params.idRecord || '').trim();
  let syncedDeleteIgd = false;
  if (target === 'VK') {
    const idx = pState.vkTrx.findIndex((v) => v.idVk === idRecord);
    if (idx < 0) {
      res.status(404).json({ error: 'Transaksi VK tidak ditemukan.' });
      return;
    }
    const bed = pState.vkTrx[idx].kodeBedVk;
    pState.vkTrx.splice(idx, 1);
    if (bed) setPonekBedStatus(pState, bed, 'READY', '');
  } else {
    const idx = pState.ponekTrx.findIndex((p) => p.idPonek === idRecord);
    if (idx < 0) {
      res.status(404).json({ error: 'Transaksi PONEK tidak ditemukan.' });
      return;
    }
    const bed = pState.ponekTrx[idx].kodeBedPonek;
    pState.ponekTrx.splice(idx, 1);
    if (bed) setPonekBedStatus(pState, bed, 'READY', '');
    if (state.igd) {
      syncedDeleteIgd = syncDeleteFromPonekToIgd(idRecord, state.igd);
    }
  }
  saveState(state);
  pushAudit(user, 'DELETE', target === 'VK' ? 'ponek_vk_trx' : 'ponek_trx', idRecord, 'VK', `Menghapus transaksi ${idRecord}`, null, null);
  broadcastEvent('ponek:updated', { action: 'deleted', target, idRecord }, 'ALL');
  if (syncedDeleteIgd) {
    broadcastEvent('igd:updated', { action: 'deleted_from_ponek', idPonek: idRecord }, 'IGD');
  }
  broadcastEvent('pmkp:updated', { action: 'ponek_sync' }, 'ALL');
  res.json({ success: true, message: syncedDeleteIgd ? `Transaksi ${idRecord} dihapus & disinkronkan ke IGD.` : `Transaksi ${idRecord} dihapus.` });
});

app.post('/api/ponek/sensus', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditPonekOperational(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mengonfirmasi tutup shift.' });
    return;
  }
  const pState = ensurePonekState();
  const b = (req.body || {}) as Record<string, unknown>;
  const tanggal = String(b.tanggal || getPonekWibToday()).slice(0, 10);
  const pInfo = getPonekPeriodeInfo(tanggal);
  const subUnit = (b.subUnit === 'VK_BERSALIN' ? 'VK_BERSALIN' : 'IGD_PONEK') as PonekSensusShift['subUnit'];
  const sif = String(b.sif || 'SIF 1 Pagi') as PonekSensusShift['sif'];
  const idSensus = `SNS-${pInfo.tanggal.replace(/-/g, '')}-${subUnit}-${sif.replace(/\s+/g, '')}`;
  const rec: PonekSensusShift = {
    idSensus,
    tanggal: pInfo.tanggal,
    periodeBulan: pInfo.periodeBulan,
    periodeTriwulan: pInfo.periodeTriwulan,
    tahun: pInfo.tahun,
    subUnit,
    sif,
    petugasPj: String(b.petugasPj || user.namaLengkap),
    totalPasienShift: Number(b.totalPasienShift || 0),
    totalPersalinanVk: Number(b.totalPersalinanVk || 0),
    totalScCito: Number(b.totalScCito || 0),
    totalPebEklamsia: Number(b.totalPebEklamsia || 0),
    totalRujukanMasuk: Number(b.totalRujukanMasuk || 0),
    totalRujukanKeluar: Number(b.totalRujukanKeluar || 0),
    totalKelahiranHidup: Number(b.totalKelahiranHidup || 0),
    statusKonfirmasi: b.statusKonfirmasi === 'Nihil Pasien' ? 'Nihil Pasien' : 'Ada Pasien',
    catatanOperanShift: String(b.catatanOperanShift || ''),
    timestampKonfirmasi: new Date().toISOString().replace('T', ' ').slice(0, 19),
  };
  const idx = pState.sensusShift.findIndex((x) => x.idSensus === idSensus);
  if (idx >= 0) pState.sensusShift[idx] = rec;
  else pState.sensusShift.unshift(rec);
  saveState(state);
  pushAudit(user, 'INSERT', 'ponek_sensus', rec.idSensus, 'VK', `Tutup shift ${subUnit} (${sif})`, null, { status: rec.statusKonfirmasi });
  broadcastEvent('ponek:updated', { action: 'sensus_saved', id: rec.idSensus }, 'ALL');
  res.json({ success: true, record: rec, message: `Tutup shift ${subUnit === 'IGD_PONEK' ? 'IGD PONEK' : 'VK Bersalin'} (${sif}) terkonfirmasi.` });
});

app.post('/api/ponek/alat-skp', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditPonekOperational(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mengisi checklist Kit/SKP.' });
    return;
  }
  const pState = ensurePonekState();
  const b = (req.body || {}) as Record<string, unknown>;
  const tanggal = String(b.tanggal || getPonekWibToday()).slice(0, 10);
  const pInfo = getPonekPeriodeInfo(tanggal);
  const subUnit = (b.subUnit === 'VK_BERSALIN' ? 'VK_BERSALIN' : 'IGD_PONEK') as PonekAlatSkpLog['subUnit'];
  const rec: PonekAlatSkpLog = {
    idLog: `SKP-${pInfo.tanggal.replace(/-/g, '')}-${subUnit}-${Date.now().toString().slice(-4)}`,
    tanggal: pInfo.tanggal,
    periodeBulan: pInfo.periodeBulan,
    periodeTriwulan: pInfo.periodeTriwulan,
    tahun: pInfo.tahun,
    subUnit,
    sif: String(b.sif || 'SIF 1 Pagi') as PonekAlatSkpLog['sif'],
    cekKitMgso4Peb: String(b.cekKitMgso4Peb || 'Siap Pakai') as PonekAlatSkpLog['cekKitMgso4Peb'],
    cekKitHppPerdarahan: String(b.cekKitHppPerdarahan || 'Siap Pakai') as PonekAlatSkpLog['cekKitHppPerdarahan'],
    cekInfantWarmerResus: String(b.cekInfantWarmerResus || 'Siap Pakai') as PonekAlatSkpLog['cekInfantWarmerResus'],
    cekCtgDoppler: String(b.cekCtgDoppler || 'Siap Pakai') as PonekAlatSkpLog['cekCtgDoppler'],
    cekPartusSetSteril: String(b.cekPartusSetSteril || 'Siap Pakai') as PonekAlatSkpLog['cekPartusSetSteril'],
    cekCrashCartOksigen: String(b.cekCrashCartOksigen || 'Siap Pakai') as PonekAlatSkpLog['cekCrashCartOksigen'],
    skp1IdentifikasiIbuBayiNum: Number(b.skp1IdentifikasiIbuBayiNum || 0),
    skp1IdentifikasiIbuBayiDenum: Number(b.skp1IdentifikasiIbuBayiDenum || 0),
    skp2KomunikasiNum: Number(b.skp2KomunikasiNum || 0),
    skp2KomunikasiDenum: Number(b.skp2KomunikasiDenum || 0),
    skp3HighAlertMgso4OksitosinNum: Number(b.skp3HighAlertMgso4OksitosinNum || 0),
    skp3HighAlertMgso4OksitosinDenum: Number(b.skp3HighAlertMgso4OksitosinDenum || 0),
    skp4TepatProsedurNum: Number(b.skp4TepatProsedurNum || 0),
    skp4TepatProsedurDenum: Number(b.skp4TepatProsedurDenum || 0),
    skp5HandHygieneNum: Number(b.skp5HandHygieneNum || 0),
    skp5HandHygieneDenum: Number(b.skp5HandHygieneDenum || 0),
    skp6CegahJatuhNum: Number(b.skp6CegahJatuhNum || 0),
    skp6CegahJatuhDenum: Number(b.skp6CegahJatuhDenum || 0),
    petugasInput: user.namaLengkap,
  };
  pState.alatSkp.unshift(rec);
  saveState(state);
  pushAudit(user, 'INSERT', 'ponek_alat_skp', rec.idLog, 'VK', `Checklist Kit & 6 SKP ${subUnit}`, null, null);
  broadcastEvent('ponek:updated', { action: 'alat_skp_saved', id: rec.idLog }, 'ALL');
  res.json({ success: true, record: rec, message: 'Checklist Kit Emergency & 6 SKP tersimpan.' });
});

app.post('/api/ponek/sdm-kendala', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  const b = (req.body || {}) as Record<string, unknown>;
  const tipe = String(b.tipeRecord || 'KENDALA_RTL') as PonekSdmKendalaRecord['tipeRecord'];
  const allowed =
    tipe === 'LAPORAN'
      ? canEditPonekOperational(user) || canManagePonekSdmKendala(user)
      : canManagePonekSdmKendala(user);
  if (!allowed) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mengelola SDM/IKM/RTL PONEK & VK.' });
    return;
  }
  const pState = ensurePonekState();
  const periodeBulan = String(b.periodeBulan || getPonekWibToday().slice(0, 7));
  const idRecord = String(b.idRecord || '').trim() || `REC-${Date.now()}`;
  const rec: PonekSdmKendalaRecord = {
    idRecord,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
    tipeRecord: tipe,
    periodeBulan,
    tahun: Number(b.tahun || periodeBulan.slice(0, 4)),
    subUnit: String(b.subUnit || 'GABUNGAN') as PonekSdmKendalaRecord['subUnit'],
    pembuat: user.namaLengkap,
    judulAtauNama: String(b.judulAtauNama || '').trim(),
    kategoriAtauJabatan: String(b.kategoriAtauJabatan || '').trim(),
    nilaiAngka1: b.nilaiAngka1 === '' || b.nilaiAngka1 === undefined ? '' : Number(b.nilaiAngka1),
    nilaiAngka2: b.nilaiAngka2 === '' || b.nilaiAngka2 === undefined ? '' : Number(b.nilaiAngka2),
    detailDeskripsi: String(b.detailDeskripsi || '').trim(),
    rencanaTindakLanjut: String(b.rencanaTindakLanjut || '').trim(),
    statusRtl: String(b.statusRtl || 'Proses') as PonekSdmKendalaRecord['statusRtl'],
  };
  const idx = pState.sdmKendala.findIndex((r) => r.idRecord === idRecord);
  if (idx >= 0) pState.sdmKendala[idx] = rec;
  else pState.sdmKendala.unshift(rec);
  saveState(state);
  pushAudit(user, idx >= 0 ? 'UPDATE' : 'INSERT', 'ponek_sdm_kendala', rec.idRecord, 'VK', `Simpan ${tipe}: ${rec.judulAtauNama}`, null, null);
  broadcastEvent('ponek:updated', { action: 'sdm_kendala_saved', id: rec.idRecord }, 'ALL');
  res.json({ success: true, record: rec, message: `Data ${tipe} berhasil disimpan.` });
});

app.post('/api/ponek/asuhan', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canEditPonekOperational(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin menambah atau mengubah Asuhan Kebidanan.' });
    return;
  }
  const b = (req.body || {}) as Record<string, unknown>;
  const namaPasien = String(b.namaPasien || '').trim();
  if (!namaPasien) {
    res.status(400).json({ error: 'Nama pasien wajib diisi.' });
    return;
  }
  const pState = ensurePonekState();
  const list = pState.asuhanKebidanan || (pState.asuhanKebidanan = []);
  const tanggal = String(b.tanggal || getPonekWibToday()).slice(0, 10);
  const pInfo = getPonekPeriodeInfo(tanggal);
  const validJenis: PonekAsuhanJenis[] = ['HAMIL', 'POST_PARTUM', 'BAYI_SEHAT', 'ABORTUS'];
  const jenisRaw = String(b.jenisAsuhan || 'HAMIL') as PonekAsuhanJenis;
  const jenisAsuhan: PonekAsuhanJenis = validJenis.includes(jenisRaw) ? jenisRaw : 'HAMIL';
  const validStatus: PonekAsuhanStatus[] = ['PEMANTAUAN', 'SELESAI', 'DIRUJUK'];
  const statusRaw = String(b.statusAsuhan || 'PEMANTAUAN') as PonekAsuhanStatus;
  const statusAsuhan: PonekAsuhanStatus = validStatus.includes(statusRaw) ? statusRaw : 'PEMANTAUAN';
  const statusKondisi: PonekAsuhanKondisi =
    String(b.statusKondisi || 'NORMAL') === 'DENGAN_PENYULIT' ? 'DENGAN_PENYULIT' : 'NORMAL';
  const subUnit: PonekAsuhanRecord['subUnit'] =
    String(b.subUnit || 'VK_BERSALIN') === 'IGD_PONEK' ? 'IGD_PONEK' : 'VK_BERSALIN';
  const rawId = String(b.idAsuhan || '').trim();
  const existingIdx = rawId ? list.findIndex((r) => r.idAsuhan === rawId) : -1;
  const existing = existingIdx >= 0 ? list[existingIdx] : null;
  const idAsuhan =
    rawId ||
    generatePonekSeqId(
      list.map((r) => r.idAsuhan),
      'ASH',
      pInfo.tahun
    );
  const checklistInput = b.checklist && typeof b.checklist === 'object' ? (b.checklist as Record<string, unknown>) : {};
  const checklist: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(checklistInput)) {
    checklist[k] = Boolean(v);
  }
  const paramInput =
    b.parameterKhusus && typeof b.parameterKhusus === 'object' ? (b.parameterKhusus as Record<string, unknown>) : {};
  const parameterKhusus: Record<string, string> = {};
  for (const [k, v] of Object.entries(paramInput)) {
    parameterKhusus[k] = String(v ?? '').trim();
  }
  const kbPascaNifas: 'Ya' | 'Tidak' =
    (jenisAsuhan === 'POST_PARTUM' || jenisAsuhan === 'ABORTUS') && String(b.kbPascaNifas || 'Tidak') === 'Ya'
      ? 'Ya'
      : 'Tidak';
  const isGawatMaternal: 'Ya' | 'Tidak' =
    jenisAsuhan === 'ABORTUS'
      ? 'Ya'
      : jenisAsuhan === 'BAYI_SEHAT'
        ? 'Tidak'
        : String(b.isGawatMaternal || 'Tidak') === 'Ya'
          ? 'Ya'
          : 'Tidak';

  const rec: PonekAsuhanRecord = {
    idAsuhan,
    timestampInput: existing?.timestampInput || new Date().toISOString().replace('T', ' ').slice(0, 19),
    tanggal,
    jam: String(b.jam || '08:00').slice(0, 5),
    periodeBulan: pInfo.periodeBulan,
    tahun: pInfo.tahun,
    shift: String(b.shift || 'SIF 1 Pagi') as PonekAsuhanRecord['shift'],
    subUnit,
    jenisAsuhan,
    statusAsuhan,
    statusKondisi,
    isGawatMaternal,
    kbPascaNifas,
    metodeKb: kbPascaNifas === 'Ya' ? String(b.metodeKb || 'Konseling Saja').trim() : '',
    linkedPonekId: String(b.linkedPonekId || '').trim(),
    linkedVkId: String(b.linkedVkId || '').trim(),
    kodeBed: String(b.kodeBed || '').trim(),
    noRm: String(b.noRm || '').trim(),
    namaPasien,
    bidanPenanggungJawab: String(b.bidanPenanggungJawab || user.namaLengkap).trim() || user.namaLengkap,
    tdSistolik: String(b.tdSistolik || '').trim(),
    tdDiastolik: String(b.tdDiastolik || '').trim(),
    nadi: String(b.nadi || '').trim(),
    suhu: String(b.suhu || '').trim(),
    rr: String(b.rr || '').trim(),
    parameterKhusus,
    soapS: String(b.soapS || '').trim(),
    soapO: String(b.soapO || '').trim(),
    soapA: String(b.soapA || '').trim(),
    soapP: String(b.soapP || '').trim(),
    checklist,
    catatanTambahan: String(b.catatanTambahan || '').trim(),
  };

  if (existingIdx >= 0) list[existingIdx] = rec;
  else list.unshift(rec);
  saveState(state);
  pushAudit(
    user,
    existingIdx >= 0 ? 'UPDATE' : 'INSERT',
    'ponek_asuhan',
    rec.idAsuhan,
    'VK',
    `Asuhan Kebidanan ${rec.jenisAsuhan} (${rec.subUnit})`,
    null,
    null
  );
  broadcastEvent('ponek:updated', { action: 'asuhan_saved', id: rec.idAsuhan }, 'ALL');
  res.json({
    success: true,
    record: rec,
    message: existingIdx >= 0 ? `Asuhan ${rec.idAsuhan} berhasil diperbarui.` : `Asuhan ${rec.idAsuhan} berhasil disimpan.`,
  });
});

app.delete('/api/ponek/asuhan/:idAsuhan', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canDeletePonek(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin menghapus catatan Asuhan Kebidanan.' });
    return;
  }
  const pState = ensurePonekState();
  const list = pState.asuhanKebidanan || (pState.asuhanKebidanan = []);
  const idAsuhan = String(req.params.idAsuhan || '').trim();
  const idx = list.findIndex((r) => r.idAsuhan === idAsuhan);
  if (idx < 0) {
    res.status(404).json({ error: 'Catatan Asuhan Kebidanan tidak ditemukan.' });
    return;
  }
  const [removed] = list.splice(idx, 1);
  saveState(state);
  pushAudit(user, 'DELETE', 'ponek_asuhan', idAsuhan, 'VK', `Hapus Asuhan ${removed.jenisAsuhan}`, null, null);
  broadcastEvent('ponek:updated', { action: 'asuhan_deleted', id: idAsuhan }, 'ALL');
  res.json({ success: true, message: `Asuhan ${idAsuhan} berhasil dihapus.` });
});

app.put('/api/ponek/kinerja-targets', requireAuth, requirePonekAccess, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!canManagePonekSdmKendala(user)) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mengatur target Kinerja VK & PONEK.' });
    return;
  }
  const pState = ensurePonekState();
  const body = (req.body || {}) as Record<string, unknown>;
  const nextTargets: Partial<Record<PonekKinerjaKey, number>> = {};
  for (const def of PONEK_KINERJA_DEFS) {
    const raw = body[def.key];
    if (raw === '' || raw === null || raw === undefined) continue;
    const num = Number(raw);
    if (Number.isFinite(num) && num > 0) {
      nextTargets[def.key] = Math.round(num);
    }
  }
  pState.kinerjaTargets = nextTargets;
  saveState(state);
  pushAudit(user, 'UPDATE', 'ponek_kinerja_targets', 'default', 'VK', 'Perbarui target opsional 7 Kinerja VK & PONEK', null, null);
  broadcastEvent('ponek:updated', { action: 'kinerja_targets_saved' }, 'ALL');
  res.json({ success: true, kinerjaTargets: nextTargets, message: 'Target opsional 7 Kinerja VK & PONEK tersimpan.' });
});

// ===================== AUDIT LOGS =====================
app.get('/api/audit-logs', requireAuth, requireFeature('audit_log'), (req: AuthedRequest, res) => {
  const user = req.user!;
  const allowAll = canCrossUnit(user);
  const logs = allowAll
    ? state.auditLogs
    : state.auditLogs.filter((l) => l.unitCode === user.unitCode || l.unitCode === 'ALL');
  res.json({ logs });
});

// ===================== VITE DEV / STATIC PROD =====================
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.join(distDir, 'assets');
    app.use(
      '/assets',
      express.static(assetsDir, {
        maxAge: '1y',
        immutable: true,
        fallthrough: true,
      })
    );
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (/\.(js|css|woff2?|png|jpe?g|svg|webp|ico)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SIM-YANMED RSUD Rengasdengklok running on http://localhost:${PORT} (mode: ${SUPABASE_CONFIGURED ? 'supabase' : 'demo'})`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
