import { store } from '@/lib/mock/store';
import type { AuthSession, User } from '@/types';
import { generateId } from '@/lib/utils';

const SESSION_KEY = 'jacoh-admin-session';

export interface AuthStatus {
  authenticated: boolean;
  totpRequired: boolean;
  lockedUntil: number;
  remainingAttempts: number;
}

export interface LoginResult {
  success: boolean;
  session?: AuthSession;
  error?: string;
  lockedUntil?: number;
  remainingAttempts?: number;
}

export async function fetchAuthStatus(): Promise<AuthStatus | null> {
  try {
    const res = await fetch('/api/auth/login', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as AuthStatus;
  } catch {
    return null;
  }
}

export async function login(accessCode: string, totpCode?: string): Promise<LoginResult> {
  const roles = store.getRoles();
  const superAdminRole = roles.find(r => r.role_name === 'super_admin');
  if (!superAdminRole) {
    return { success: false, error: 'Administrator role not configured.' };
  }

  const users = store.getUsers();
  const user = users.find(u => u.role_id === superAdminRole.role_id);

  if (!user) {
    return { success: false, error: 'Administrator account not found.' };
  }

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessCode, totpCode }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    valid?: boolean;
    error?: string;
    lockedUntil?: number;
    remainingAttempts?: number;
  };

  if (!res.ok || !payload.valid) {
    if (payload.lockedUntil && payload.lockedUntil > Date.now()) {
      await logActivity(
        user.user_id,
        null,
        'account_locked',
        'user',
        user.user_id,
        'Sign-in temporarily locked after failed attempts'
      );
    }
    return {
      success: false,
      error: payload.error || 'Invalid credentials.',
      lockedUntil: payload.lockedUntil ?? 0,
      remainingAttempts: payload.remainingAttempts,
    };
  }

  const role = superAdminRole;

  // Reset failed attempts and update last_login
  const now = new Date().toISOString();
  const updated = users.map(u => {
    if (u.user_id === user.user_id) {
      return { ...u, failed_attempts: 0, last_login_at: now };
    }
    return u;
  });
  store.setUsers(updated);

  const session: AuthSession = {
    user_id: user.user_id,
    email: user.email,
    full_name: user.full_name,
    role_name: role.role_name,
    organization_id: user.organization_id,
    logged_in_at: now,
  };

  // Save session to localStorage
  if (typeof window !== 'undefined') {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  await logActivity(user.user_id, null, 'login', 'user', user.user_id, 'Logged in successfully');

  return { success: true, session };
}

export async function logout(): Promise<void> {
  const session = getSession();
  if (session) {
    await logActivity(session.user_id, null, 'logout', 'user', session.user_id, 'Logged out');
  }
  if (typeof window !== 'undefined') {
    localStorage.removeItem(SESSION_KEY);
    await fetch('/api/auth/login', { method: 'DELETE' }).catch(() => undefined);
  }
}

export function clearLocalSession(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(SESSION_KEY);
  }
}

export function getSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function isAuthenticated(): boolean {
  return getSession() !== null;
}

// Helper to log activities (used by all services)
export async function logActivity(
  userId: string,
  organizationId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  details: string
): Promise<void> {
  const logs = store.getActivityLogs();
  logs.unshift({
    log_id: generateId(),
    user_id: userId,
    organization_id: organizationId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    details,
    ip_address: '192.168.1.' + Math.floor(Math.random() * 254 + 1),
    created_at: new Date().toISOString(),
  });
  store.setActivityLogs(logs);
}
