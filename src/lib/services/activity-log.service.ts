import { store } from '@/lib/mock/store';
import type { ActivityLog } from '@/types';

export async function getActivityLogs(): Promise<ActivityLog[]> {
  return store.getActivityLogs().sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function getRecentActivityLogs(limit: number = 10): Promise<ActivityLog[]> {
  const logs = await getActivityLogs();
  return logs.slice(0, limit);
}

export async function getActivityLogsByOrg(orgId: string): Promise<ActivityLog[]> {
  const logs = await getActivityLogs();
  return logs.filter(l => l.organization_id === orgId);
}

export async function getActivityLogsByUser(userId: string): Promise<ActivityLog[]> {
  const logs = await getActivityLogs();
  return logs.filter(l => l.user_id === userId);
}
