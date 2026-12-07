const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const AUTH_TOKEN_KEY = 'br_auth_token';

export function apiUrl(path: string): string {
  if (!path.startsWith('/')) return path;
  return RAW_API_BASE ? `${RAW_API_BASE}${path}` : path;
}

export function getStoredAuthToken(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return window.sessionStorage.getItem(AUTH_TOKEN_KEY) || undefined;
  } catch {
    return undefined;
  }
}

export function setStoredAuthToken(token?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export function clearStoredAuthToken(): void {
  setStoredAuthToken(undefined);
}

export function getDateWindow(advanceDays = 7): { minDate: string; maxDate: string } {
  const today = new Date();
  const max = new Date(today);
  max.setDate(today.getDate() + advanceDays);
  const toYmd = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };
  return { minDate: toYmd(today), maxDate: toYmd(max) };
}

export function isDateWithinWindow(dateStr: string, advanceDays = 7): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const { minDate, maxDate } = getDateWindow(advanceDays);
  return dateStr >= minDate && dateStr <= maxDate;
}

export function normalizeBdPhone(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, '').trim();
  if (cleaned.startsWith('+880')) return `0${cleaned.slice(4)}`;
  if (cleaned.startsWith('880') && cleaned.length === 13) return `0${cleaned.slice(3)}`;
  return cleaned;
}

export function isValidBdPhone(raw: string): boolean {
  return /^01[3-9]\d{8}$/.test(normalizeBdPhone(raw));
}

export interface PasswordCheck {
  hasMinLen: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  isValid: boolean;
  strengthLabel: 'Weak' | 'Fair' | 'Strong';
}

// Required policy: minimum 6 chars, 1 uppercase letter (A-Z), 1 lowercase letter (a-z)
export function evaluatePassword(password: string): PasswordCheck {
  const hasMinLen = password.length >= 6;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>_\-+=[\]\\/;'`~]/.test(password);
  const isValid = hasMinLen && hasUpper && hasLower;

  let strengthLabel: 'Weak' | 'Fair' | 'Strong' = 'Weak';
  if (isValid && (password.length >= 8 || hasNumber || hasSpecial)) {
    strengthLabel = 'Strong';
  } else if (isValid || (hasMinLen && (hasUpper || hasLower))) {
    strengthLabel = 'Fair';
  }

  return {
    hasMinLen,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    isValid,
    strengthLabel,
  };
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const authToken = token || getStoredAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(apiUrl(url), {
    credentials: 'include',
    ...options,
    headers,
  });
  if (res.status === 401 && authToken) {
    clearStoredAuthToken();
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || `Request failed (${res.status})`);
  }
  return json as T;
}
