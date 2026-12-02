const LOCK_STORAGE_KEY = 'deltaboom_access_lock_v1';
const EXPECTED_PASSCODE = '2391038';
export const LOCKOUT_DURATION_MS = 60_000;

export interface GateCheckResult {
  status: 'empty' | 'unlocked' | 'locked';
  lockedUntil: number | null;
  message: string;
}

export function getActiveLockUntil(now = Date.now(), storage?: Storage): number | null {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return null;
    const raw = store.getItem(LOCK_STORAGE_KEY);
    if (!raw) return null;
    const until = Number(raw);
    if (!Number.isFinite(until) || until <= now) {
      store.removeItem(LOCK_STORAGE_KEY);
      return null;
    }
    return until;
  } catch {
    return null;
  }
}

export function persistLockUntil(until: number, storage?: Storage): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return;
    store.setItem(LOCK_STORAGE_KEY, String(until));
  } catch {
    // Ignore storage errors
  }
}

export function verifyAccessPasscode(
  input: string,
  now = Date.now(),
  storage?: Storage,
): GateCheckResult {
  const existingLock = getActiveLockUntil(now, storage);
  if (existingLock && existingLock > now) {
    return {
      status: 'locked',
      lockedUntil: existingLock,
      message: 'Sistem kilitli! Güvenlik kilidinin açılmasını bekleyin.',
    };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return {
      status: 'empty',
      lockedUntil: null,
      message: 'Lütfen şifreyi girin.',
    };
  }

  if (trimmed === EXPECTED_PASSCODE) {
    return {
      status: 'unlocked',
      lockedUntil: null,
      message: 'Erişim onaylandı. Hoş geldiniz!',
    };
  }

  const lockedUntil = now + LOCKOUT_DURATION_MS;
  persistLockUntil(lockedUntil, storage);
  return {
    status: 'locked',
    lockedUntil,
    message: 'Yanlış şifre! Sistem kilitlendi.',
  };
}
