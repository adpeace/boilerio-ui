import { apiClient } from './client';
import type { ScheduleEntry, ScheduleEntryKey, Summary } from './types';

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
