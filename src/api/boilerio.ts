import { apiClient } from './client';
import type { ScheduleEntry, ScheduleEntryKey, Summary, SystemConfig } from './types';

export async function getSummary(signal?: AbortSignal): Promise<Summary> {
    const response = await apiClient.get<Summary>('summary', { signal });
    return response.data;
}

export async function getZoneSchedule(
    zoneId: number, signal?: AbortSignal,
): Promise<ScheduleEntry[]> {
    const response = await apiClient.get<ScheduleEntry[]>(`zones/${zoneId}/schedule`, { signal });
    return response.data;
}

function scheduleForm(zoneId: number, entry: ScheduleEntryKey): FormData {
    const form = new FormData();
    form.set('zone', String(zoneId));
    form.set('day', String(entry.day));
    form.set('time', entry.time);
    return form;
}

export async function addScheduleEntry(
    zoneId: number, entry: ScheduleEntry, signal?: AbortSignal,
): Promise<void> {
    const form = scheduleForm(zoneId, entry);
    form.set('temp', String(entry.temp));
    await apiClient.post('schedule/new_entry', form, { signal });
}

export async function deleteScheduleEntry(
    zoneId: number, entry: ScheduleEntryKey, signal?: AbortSignal,
): Promise<void> {
    await apiClient.post('schedule/delete_entry', scheduleForm(zoneId, entry), { signal });
}

export async function getSystemConfig(signal?: AbortSignal): Promise<SystemConfig> {
    const response = await apiClient.get<SystemConfig>('system', { signal });
    const zone = response.data?.timezone;
    if (typeof zone !== 'string' || !zone) throw new Error('Missing heating timezone');
    // Check support before displaying or editing any local heating times.
    new Intl.DateTimeFormat('en', { timeZone: zone }).format(0);
    return response.data;
}
