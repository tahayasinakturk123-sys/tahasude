const PIN_HASH_KEY = 'olu_pin_hash_v1';
const PIN_UNLOCKED_KEY = 'olu_pin_unlocked_v1';
const APP_SALT = 'bizim-kucuk-evrenimiz::taha-asude::v1';

async function hashPin(pin: string): Promise<string> {
  const input = `${APP_SALT}::${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Simple deterministic fallback for non-HTTPS local testing
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb_${(h >>> 0).toString(16)}`;
}

export function isPinEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(localStorage.getItem(PIN_HASH_KEY));
}

export function isSessionUnlocked(): boolean {
  if (typeof window === 'undefined') return true;
  if (!isPinEnabled()) return true;
  return sessionStorage.getItem(PIN_UNLOCKED_KEY) === '1';
}

export function markSessionUnlocked(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(PIN_UNLOCKED_KEY, '1');
}

export function lockSession(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(PIN_UNLOCKED_KEY);
}

export async function setPinCode(pin4: string): Promise<void> {
  if (!/^\d{4}$/.test(pin4)) {
    throw new Error('PIN tam olarak 4 rakamdan oluşmalıdır.');
  }
  const hash = await hashPin(pin4);
  localStorage.setItem(PIN_HASH_KEY, hash);
  markSessionUnlocked();
}

export async function verifyPinCode(pin4: string): Promise<boolean> {
  const stored = localStorage.getItem(PIN_HASH_KEY);
  if (!stored) return true;
  const candidate = await hashPin(pin4);
  return candidate === stored;
}

export function disablePinCode(): void {
  localStorage.removeItem(PIN_HASH_KEY);
  sessionStorage.removeItem(PIN_UNLOCKED_KEY);
}
