import { store } from '@/lib/mock/store';
import type { User, UserFormInput, Role } from '@/types';
import { generateId } from '@/lib/utils';
import { logActivity, getSession } from './auth.service';

export async function getUsers(): Promise<User[]> {
  return store.getUsers();
}

export async function getUserById(id: string): Promise<User | undefined> {
  return store.getUsers().find(u => u.user_id === id);
}

export async function getUsersByOrg(orgId: string): Promise<User[]> {
  return store.getUsers().filter(u => u.organization_id === orgId);
}

export async function getRoles(): Promise<Role[]> {
  return store.getRoles();
}

export async function createUser(input: UserFormInput): Promise<{ success: boolean; user?: User; error?: string }> {
  const roles = store.getRoles();
  const role = roles.find(r => r.role_id === input.role_id);

  // Enforce only ONE super_admin
  if (role && role.role_name === 'super_admin') {
    const existingSuperAdmin = store.getUsers().find(u => {
      const uRole = roles.find(r => r.role_id === u.role_id);
      return uRole?.role_name === 'super_admin';
    });
    if (existingSuperAdmin) {
      return { success: false, error: 'Only one super administrator account is allowed.' };
    }
  }

  // Check email uniqueness
  const existing = store.getUsers().find(u => u.email === input.email);
  if (existing) {
    return { success: false, error: 'A user with this email already exists.' };
  }

  const users = store.getUsers();
  const now = new Date().toISOString();
  const newUser: User = {
    user_id: generateId(),
    organization_id: input.organization_id,
    role_id: input.role_id,
    full_name: input.full_name,
    email: input.email,
    password_hash: `hashed_${input.password}`,
    phone: input.phone,
    status: 'active',
    failed_attempts: 0,
    last_login_at: null,
    created_at: now,
  };

  users.push(newUser);
  store.setUsers(users);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, input.organization_id, 'create_user', 'user', newUser.user_id, `Created user ${input.full_name}`);
  }

  return { success: true, user: newUser };
}

export async function updateUser(id: string, input: Partial<UserFormInput>): Promise<User | undefined> {
  const users = store.getUsers();
  const idx = users.findIndex(u => u.user_id === id);
  if (idx === -1) return undefined;

  const { password, ...otherFields } = input;
  const updates: Partial<User> = { ...otherFields };
  if (password) {
    updates.password_hash = `hashed_${password}`;
  }

  users[idx] = { ...users[idx], ...updates };
  store.setUsers(users);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, users[idx].organization_id, 'update_user', 'user', id, `Updated user ${users[idx].full_name}`);
  }

  return users[idx];
}

export async function deactivateUser(id: string): Promise<void> {
  const users = store.getUsers();
  const idx = users.findIndex(u => u.user_id === id);
  if (idx === -1) return;

  users[idx] = { ...users[idx], status: 'inactive' };
  store.setUsers(users);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, users[idx].organization_id, 'deactivate_user', 'user', id, `Deactivated user ${users[idx].full_name}`);
  }
}

export async function reactivateUser(id: string): Promise<void> {
  const users = store.getUsers();
  const idx = users.findIndex(u => u.user_id === id);
  if (idx === -1) return;

  users[idx] = { ...users[idx], status: 'active' };
  store.setUsers(users);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, users[idx].organization_id, 'reactivate_user', 'user', id, `Reactivated user ${users[idx].full_name}`);
  }
}

export async function unlockUser(id: string): Promise<void> {
  const users = store.getUsers();
  const idx = users.findIndex(u => u.user_id === id);
  if (idx === -1) return;

  users[idx] = { ...users[idx], status: 'active', failed_attempts: 0 };
  store.setUsers(users);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, users[idx].organization_id, 'unlock_user', 'user', id, `Unlocked user ${users[idx].full_name}`);
  }
}

export async function resetPassword(id: string, newPassword: string): Promise<void> {
  const users = store.getUsers();
  const idx = users.findIndex(u => u.user_id === id);
  if (idx === -1) return;

  users[idx] = { ...users[idx], password_hash: `hashed_${newPassword}` };
  store.setUsers(users);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, users[idx].organization_id, 'reset_password', 'user', id, `Reset password for ${users[idx].full_name}`);
  }
}

export async function getUserRole(userId: string): Promise<Role | undefined> {
  const user = store.getUsers().find(u => u.user_id === userId);
  if (!user) return undefined;
  return store.getRoles().find(r => r.role_id === user.role_id);
}
