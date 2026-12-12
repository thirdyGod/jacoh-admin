import { store } from '@/lib/mock/store';
import type { SystemSetting } from '@/types';
import { generateId } from '@/lib/utils';
import { logActivity, getSession } from './auth.service';

export async function getSettings(): Promise<SystemSetting[]> {
  return store.getSystemSettings();
}

export async function getSetting(key: string): Promise<string | undefined> {
  const setting = store.getSystemSettings().find(s => s.setting_key === key);
  return setting?.setting_value;
}

export async function updateSetting(key: string, value: string): Promise<SystemSetting> {
  const settings = store.getSystemSettings();
  const idx = settings.findIndex(s => s.setting_key === key);
  const session = getSession();
  const now = new Date().toISOString();

  if (idx === -1) {
    const newSetting: SystemSetting = {
      setting_id: generateId(),
      setting_key: key,
      setting_value: value,
      updated_by: session?.user_id ?? 'system',
      updated_at: now,
    };
    settings.push(newSetting);
    store.setSystemSettings(settings);

    if (session) {
      await logActivity(session.user_id, null, 'update_settings', 'settings', newSetting.setting_id, `Created setting ${key} = ${value}`);
    }

    return newSetting;
  }

  settings[idx] = {
    ...settings[idx],
    setting_value: value,
    updated_by: session?.user_id ?? 'system',
    updated_at: now,
  };
  store.setSystemSettings(settings);

  if (session) {
    await logActivity(session.user_id, null, 'update_settings', 'settings', settings[idx].setting_id, `Updated setting ${key} to ${value}`);
  }

  return settings[idx];
}

export async function updateMultipleSettings(updates: Record<string, string>): Promise<void> {
  for (const [key, value] of Object.entries(updates)) {
    await updateSetting(key, value);
  }
}
