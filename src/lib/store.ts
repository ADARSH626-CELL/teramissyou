import {
  DEFAULT_SETTINGS,
  type AdminSettings,
  type CouponRecord,
  type DiscountTier,
  type GameAttemptRecord,
  type GameSessionRecord,
  type RedemptionRecord
} from '../types';

export interface AttemptStatus {
  usedAttempts: number;
  remainingAttempts: number;
  maxAttempts: number;
  resetIntervalHours: number;
  nextResetAtMs: number | null;
  recentAttempts: GameAttemptRecord[];
}

export interface StartedSession {
  sessionId: string;
  attemptId: string;
  startedAtMs: number;
  durationSec: number;
  deviceId: string;
}

export type CouponVerdict =
  | 'COUPON VALID'
  | 'COUPON ALREADY REDEEMED'
  | 'COUPON EXPIRED'
  | 'INVALID COUPON';

const DEVICE_ID_KEY = 'tiramisu_device_id';
const SETTINGS_KEY = 'tiramisu_settings_v1';
const ATTEMPTS_KEY = 'tiramisu_attempts_v1';
const SESSIONS_KEY = 'tiramisu_sessions_v1';
const COUPONS_KEY = 'tiramisu_coupons_v1';
const REDEMPTIONS_KEY = 'tiramisu_redemptions_v1';
const MANUAL_RESET_KEY = 'tiramisu_manual_reset_ms_v1';

// SHA-256 digest of the owner passcode
const ADMIN_PASSCODE_SHA256 = 'ee4d76da9c4f3fb2c4e462706a1aba41e9ac24c1cc1283c1a45ff3102e747516';

function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);

  const W = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let t = 0; t < 16; t++) {
      W[t] = view.getUint32(offset + t * 4, false);
    }
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, W[t - 15]) ^ rotr(18, W[t - 15]) ^ (W[t - 15] >>> 3);
      const s1 = rotr(17, W[t - 2]) ^ rotr(19, W[t - 2]) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export function verifyAdminPassword(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;
  return sha256Hex(trimmed) === ADMIN_PASSCODE_SHA256;
}

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('LocalStorage write failed:', err);
  }
}

function randomId(prefix: string, len = 10): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(len);
    crypto.getRandomValues(buf);
    for (let i = 0; i < len; i++) {
      out += chars[buf[i] % chars.length];
    }
  } else {
    for (let i = 0; i < len; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return `${prefix}_${out}`;
}

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'dev_local';
  const existing = window.localStorage.getItem(DEVICE_ID_KEY);
  if (existing && /^[a-zA-Z0-9_\-]{4,128}$/.test(existing)) {
    return existing;
  }
  const fresh = randomId('dev', 12);
  window.localStorage.setItem(DEVICE_ID_KEY, fresh);
  return fresh;
}

export function loadGlobalSettings(): AdminSettings {
  const saved = readJsonStorage<Partial<AdminSettings> | null>(SETTINGS_KEY, null);
  if (!saved) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    tiers: Array.isArray(saved.tiers) && saved.tiers.length > 0 ? saved.tiers : DEFAULT_SETTINGS.tiers
  };
}

export function saveGlobalSettings(settings: AdminSettings): AdminSettings {
  const normalized: AdminSettings = {
    cafeName: settings.cafeName.trim().slice(0, 80) || DEFAULT_SETTINGS.cafeName,
    gameDurationSec: Math.max(5, Math.min(120, Math.round(Number(settings.gameDurationSec) || 20))),
    maxAttempts: Math.max(1, Math.min(50, Math.round(Number(settings.maxAttempts) || 3))),
    resetIntervalHours: Math.max(0.1, Math.min(168, Number(settings.resetIntervalHours) || 3)),
    couponExpiryHours: Math.max(1, Math.min(720, Number(settings.couponExpiryHours) || 24)),
    maxDiscountPercent: Math.max(1, Math.min(100, Math.round(Number(settings.maxDiscountPercent) || 30))),
    isGameEnabled: Boolean(settings.isGameEnabled),
    dailyDiscountBudget: Math.max(0, Number(settings.dailyDiscountBudget) || 0),
    maxDailyCoupons: Math.max(1, Math.round(Number(settings.maxDailyCoupons) || 300)),
    tiers: settings.tiers.slice(0, 10).map((t) => ({
      minScore: Math.max(0, Math.round(Number(t.minScore) || 0)),
      maxScore: t.maxScore === null ? null : Math.max(0, Math.round(Number(t.maxScore) || 0)),
      discountPercent: Math.max(0, Math.min(100, Math.round(Number(t.discountPercent) || 0)))
    })),
    updatedAtMs: Date.now()
  };
  writeJsonStorage(SETTINGS_KEY, normalized);
  return normalized;
}

export function getManualResetAtMs(): number {
  const val = readJsonStorage<number>(MANUAL_RESET_KEY, 0);
  return typeof val === 'number' && Number.isFinite(val) ? val : 0;
}

export function loadAllAttempts(): GameAttemptRecord[] {
  const list = readJsonStorage<GameAttemptRecord[]>(ATTEMPTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function loadAllSessions(): GameSessionRecord[] {
  const list = readJsonStorage<GameSessionRecord[]>(SESSIONS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function loadAllCoupons(): CouponRecord[] {
  const list = readJsonStorage<CouponRecord[]>(COUPONS_KEY, []);
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function loadAllRedemptions(): RedemptionRecord[] {
  const list = readJsonStorage<RedemptionRecord[]>(REDEMPTIONS_KEY, []);
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function computeAttemptCycleStatus(
  allAttempts: GameAttemptRecord[],
  settings: AdminSettings,
  manualResetAtMs = 0
): AttemptStatus {
  const now = Date.now();
  const windowMs = settings.resetIntervalHours * 3600 * 1000;
  const valid = allAttempts
    .filter((a) => typeof a.createdAtMs === 'number' && a.createdAtMs > manualResetAtMs)
    .sort((a, b) => a.createdAtMs - b.createdAtMs);

  if (valid.length === 0) {
    return {
      usedAttempts: 0,
      remainingAttempts: settings.maxAttempts,
      maxAttempts: settings.maxAttempts,
      resetIntervalHours: settings.resetIntervalHours,
      nextResetAtMs: null,
      recentAttempts: []
    };
  }

  let cycleStart = valid[0].createdAtMs;
  let currentCycle: GameAttemptRecord[] = [];
  for (const att of valid) {
    if (att.createdAtMs >= cycleStart + windowMs) {
      cycleStart = att.createdAtMs;
      currentCycle = [att];
    } else {
      currentCycle.push(att);
    }
  }

  if (now >= cycleStart + windowMs) {
    return {
      usedAttempts: 0,
      remainingAttempts: settings.maxAttempts,
      maxAttempts: settings.maxAttempts,
      resetIntervalHours: settings.resetIntervalHours,
      nextResetAtMs: null,
      recentAttempts: []
    };
  }

  const usedAttempts = currentCycle.length;
  const remainingAttempts = Math.max(0, settings.maxAttempts - usedAttempts);
  const nextResetAtMs = usedAttempts >= settings.maxAttempts ? cycleStart + windowMs : null;

  return {
    usedAttempts,
    remainingAttempts,
    maxAttempts: settings.maxAttempts,
    resetIntervalHours: settings.resetIntervalHours,
    nextResetAtMs,
    recentAttempts: currentCycle
  };
}

export function getDeviceAttemptStatus(settings: AdminSettings): AttemptStatus {
  const attempts = loadAllAttempts();
  const manualResetAtMs = getManualResetAtMs();
  return computeAttemptCycleStatus(attempts, settings, manualResetAtMs);
}

export function resetDeviceAttempts(): void {
  writeJsonStorage(MANUAL_RESET_KEY, Date.now());
}

function resolveDiscountPercent(score: number, tiers: DiscountTier[], maxDiscountPercent: number): number {
  const sorted = [...tiers].sort((a, b) => Number(b.minScore) - Number(a.minScore));
  let matched = 5;
  for (const tier of sorted) {
    const min = Number(tier.minScore);
    const max = tier.maxScore === null || tier.maxScore === undefined ? Infinity : Number(tier.maxScore);
    if (score >= min && score <= max) {
      matched = Math.max(0, Math.min(100, Math.round(Number(tier.discountPercent))));
      break;
    }
  }
  return Math.min(maxDiscountPercent, matched);
}

function generateCouponCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = (n: number) => {
    let str = '';
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint8Array(n);
      crypto.getRandomValues(buf);
      for (let i = 0; i < n; i++) str += alphabet[buf[i] % alphabet.length];
    } else {
      for (let i = 0; i < n; i++) str += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return str;
  };
  return `TIRA-${pick(4)}-${pick(4)}`;
}

export function startLocalGameRound(deviceId: string, settings: AdminSettings): StartedSession {
  if (!settings.isGameEnabled) {
    throw new Error('Catch The Tiramisu is currently paused by the café.');
  }

  const status = getDeviceAttemptStatus(settings);
  if (status.remainingAttempts <= 0) {
    throw new Error(
      `You've used all ${settings.maxAttempts} chances! Come back in ${settings.resetIntervalHours} hours.`
    );
  }

  const now = Date.now();
  const sessionId = randomId('sess', 12);
  const attemptId = randomId('att', 12);

  const attemptRecord: GameAttemptRecord = {
    attemptId,
    deviceId,
    sessionId,
    createdAtMs: now,
    status: 'started'
  };
  const sessionRecord: GameSessionRecord = {
    sessionId,
    deviceId,
    attemptId,
    durationSec: settings.gameDurationSec,
    score: 0,
    discountPercent: 0,
    status: 'active',
    startedAtMs: now
  };

  const attempts = loadAllAttempts();
  attempts.push(attemptRecord);
  writeJsonStorage(ATTEMPTS_KEY, attempts.slice(-200));

  const sessions = loadAllSessions();
  sessions.push(sessionRecord);
  writeJsonStorage(SESSIONS_KEY, sessions.slice(-200));

  return {
    sessionId,
    attemptId,
    startedAtMs: now,
    durationSec: settings.gameDurationSec,
    deviceId
  };
}

export function finishLocalGameRound(
  started: StartedSession,
  finalScore: number,
  settings: AdminSettings
): CouponRecord {
  const cleanScore = Number.isFinite(finalScore)
    ? Math.max(0, Math.min(Math.floor(finalScore), settings.gameDurationSec * 6))
    : 0;

  const discountPercent = resolveDiscountPercent(
    cleanScore,
    settings.tiers,
    settings.maxDiscountPercent
  );

  const now = Date.now();
  const expiresAtMs = now + Math.round(settings.couponExpiryHours * 3600 * 1000);
  const couponCode = generateCouponCode();

  const coupon: CouponRecord = {
    couponId: couponCode,
    couponCode,
    deviceId: started.deviceId,
    sessionId: started.sessionId,
    score: cleanScore,
    discountPercent,
    status: 'active',
    createdAtMs: now,
    expiresAtMs,
    redeemedAtMs: 0,
    redeemedBy: ''
  };

  const attempts = loadAllAttempts().map((a) =>
    a.attemptId === started.attemptId ? { ...a, status: 'completed' as const } : a
  );
  writeJsonStorage(ATTEMPTS_KEY, attempts);

  const sessions = loadAllSessions().map((s) =>
    s.sessionId === started.sessionId
      ? {
          ...s,
          score: cleanScore,
          discountPercent,
          status: 'completed' as const,
          completedAtMs: now
        }
      : s
  );
  writeJsonStorage(SESSIONS_KEY, sessions);

  const coupons = loadAllCoupons();
  coupons.unshift(coupon);
  writeJsonStorage(COUPONS_KEY, coupons.slice(0, 300));

  return coupon;
}

export function verifyCouponCodeLocal(rawCode: string): {
  verdict: CouponVerdict;
  coupon: CouponRecord | null;
} {
  const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '');
  if (!cleanCode || cleanCode.length < 4) {
    return { verdict: 'INVALID COUPON', coupon: null };
  }

  const coupons = loadAllCoupons();
  const coupon = coupons.find((c) => c.couponCode.toUpperCase() === cleanCode) || null;
  if (!coupon) {
    return { verdict: 'INVALID COUPON', coupon: null };
  }
  if (coupon.status === 'redeemed') {
    return { verdict: 'COUPON ALREADY REDEEMED', coupon };
  }
  if (coupon.status === 'expired' || Date.now() > coupon.expiresAtMs) {
    return { verdict: 'COUPON EXPIRED', coupon };
  }
  return { verdict: 'COUPON VALID', coupon };
}

export function redeemCouponLocal(
  couponCode: string,
  method: 'qr_scan' | 'manual_code' | 'admin_panel'
): CouponRecord {
  const cleanCode = couponCode.trim().toUpperCase();
  const coupons = loadAllCoupons();
  const idx = coupons.findIndex((c) => c.couponCode.toUpperCase() === cleanCode);
  if (idx === -1) {
    throw new Error('INVALID COUPON');
  }

  const existing = coupons[idx];
  if (existing.status === 'redeemed') {
    throw new Error('COUPON ALREADY REDEEMED');
  }
  if (existing.status === 'expired' || Date.now() > existing.expiresAtMs) {
    throw new Error('COUPON EXPIRED');
  }

  const nowMs = Date.now();
  const updated: CouponRecord = {
    ...existing,
    status: 'redeemed',
    redeemedAtMs: nowMs,
    redeemedBy: 'Café Counter Admin'
  };

  coupons[idx] = updated;
  writeJsonStorage(COUPONS_KEY, coupons);

  const redemptions = loadAllRedemptions();
  redemptions.unshift({
    redemptionId: randomId('red', 10),
    couponId: updated.couponId,
    couponCode: updated.couponCode,
    deviceId: updated.deviceId,
    discountPercent: updated.discountPercent,
    redeemedBy: 'Café Counter Admin',
    method,
    createdAtMs: nowMs
  });
  writeJsonStorage(REDEMPTIONS_KEY, redemptions.slice(0, 300));

  return updated;
}
