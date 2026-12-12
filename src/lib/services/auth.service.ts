import { store } from '@/lib/mock/store';
import type { AuthSession, User } from '@/types';
import { generateId } from '@/lib/utils';

const SESSION_KEY = 'jacoh-admin-session';
const MAX_FAILED_ATTEMPTS = 5;

export async function login(accessCode: string): Promise<{ success: boolean; session?: AuthSession; error?: string }> {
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

  if (user.status === 'locked') {
    return { success: false, error: 'Account is locked. Contact an administrator.' };
  }

  if (user.status === 'inactive') {
    return { success: false, error: 'Account is inactive.' };
  }

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessCode }),
  });

  if (!res.ok) {
    // Increment failed attempts
    const updated = users.map(u => {
      if (u.user_id === user.user_id) {
        const newAttempts = u.failed_attempts + 1;
        return {
          ...u,
          failed_attempts: newAttempts,
          status: newAttempts >= MAX_FAILED_ATTEMPTS ? 'locked' as const : u.status,
        };
      }
      return u;
    });
    store.setUsers(updated);

    const remaining = MAX_FAILED_ATTEMPTS - (user.failed_attempts + 1);
    if (remaining <= 0) {
      await logActivity(user.user_id, null, 'account_locked', 'user', user.user_id, 'Account locked after 5 failed attempts');
      return { success: false, error: 'Account has been locked due to too many failed attempts.' };
    }
    return { success: false, error: `Invalid access code. ${remaining} attempt(s) remaining.` };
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
