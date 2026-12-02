export interface DiscountTier {
  minScore: number;
  maxScore: number | null;
  discountPercent: number;
}

export interface AdminSettings {
  cafeName: string;
  gameDurationSec: number;
  maxAttempts: number;
  resetIntervalHours: number;
  couponExpiryHours: number;
  maxDiscountPercent: number;
  isGameEnabled: boolean;
  dailyDiscountBudget: number;
  maxDailyCoupons: number;
  tiers: DiscountTier[];
  updatedAtMs?: number;
}

export interface GameAttemptRecord {
  attemptId: string;
  deviceId: string;
  sessionId: string;
  createdAtMs: number;
  status: 'started' | 'completed';
}

export interface GameSessionRecord {
  sessionId: string;
  deviceId: string;
  attemptId: string;
  durationSec: number;
  score: number;
  discountPercent: number;
  status: 'active' | 'completed';
  startedAtMs: number;
  completedAtMs?: number;
}

export interface CouponRecord {
  couponId: string;
  couponCode: string;
  deviceId: string;
  sessionId: string;
  score: number;
  discountPercent: number;
  status: 'active' | 'redeemed' | 'expired';
  createdAtMs: number;
  expiresAtMs: number;
  redeemedAtMs: number;
  redeemedBy: string;
}

export interface RedemptionRecord {
  redemptionId: string;
  couponId: string;
  couponCode: string;
  deviceId: string;
  discountPercent: number;
  redeemedBy: string;
  method: 'qr_scan' | 'manual_code' | 'admin_panel';
  createdAtMs: number;
}

export type AppScreen =
  | 'WELCOME'
  | 'INSTRUCTIONS'
  | 'GAMEPLAY'
  | 'RESULTS'
  | 'COUPON_QR'
  | 'ATTEMPTS_EXHAUSTED'
  | 'COUNTDOWN'
  | 'ADMIN_LOGIN'
  | 'ADMIN_DASHBOARD';

export const DEFAULT_SETTINGS: AdminSettings = {
  cafeName: 'Dolce Vita Tiramisu Bar',
  gameDurationSec: 20,
  maxAttempts: 3,
  resetIntervalHours: 3,
  couponExpiryHours: 24,
  maxDiscountPercent: 30,
  isGameEnabled: true,
  dailyDiscountBudget: 500,
  maxDailyCoupons: 300,
  tiers: [
    { minScore: 0, maxScore: 9, discountPercent: 5 },
    { minScore: 10, maxScore: 19, discountPercent: 10 },
    { minScore: 20, maxScore: 29, discountPercent: 15 },
    { minScore: 30, maxScore: 39, discountPercent: 20 },
    { minScore: 40, maxScore: null, discountPercent: 30 }
  ]
};
