import { apiClient, ApiError } from './client';
import { getSummary, getZoneSchedule, addScheduleEntry, deleteScheduleEntry } from './boilerio';

let originalAdapter;
let adapter;
beforeEach(() => {
    originalAdapter = apiClient.defaults.adapter;
    adapter = jest.fn(config => Promise.resolve({
        config, data: [], status: 200, statusText: 'OK', headers: {},
    }));
    apiClient.defaults.adapter = adapter;
});
afterEach(() => { apiClient.defaults.adapter = originalAdapter; });

it('reads schedules using the deployment-relative API and required header', async () => {
    const signal = new AbortController().signal;
    await expect(getZoneSchedule(7, signal)).resolves.toEqual([]);
    const request = adapter.mock.calls[0][0];
    expect(request).toMatchObject({
        baseURL: 'api/', url: 'zones/7/schedule', method: 'get', signal,
        headers: { 'X-Requested-With': 'axios' },
    });
});

it('returns summary data without exposing the transport response', async () => {
    const summary = { zones: [] };
    adapter.mockImplementation(config => Promise.resolve({config, data: summary, status: 200, headers: {}}));
    await expect(getSummary()).resolves.toEqual(summary);
    expect(adapter.mock.calls[0][0].url).toBe('summary');
});

it.each([
    ['add', addScheduleEntry, 'schedule/new_entry', { zone: '7', day: '0', time: '06:30', temp: '21.5' }],
    ['delete', deleteScheduleEntry, 'schedule/delete_entry', { zone: '7', day: '0', time: '06:30' }],
])('sends the backend form contract for %s', async (_, operation, url, fields) => {
    await expect(operation(7, {day: 0, time: '06:30', temp: 21.5})).resolves.toBeUndefined();
    const request = adapter.mock.calls[0][0];
    expect(request).toMatchObject({url, method: 'post'});
    expect(Object.fromEntries(request.data.entries())).toEqual(fields);
    expect(request.headers['X-Requested-With']).toBe('axios');
});

it('rejects failed writes with a typed error and HTTP status', async () => {
    adapter.mockRejectedValue({isAxiosError: true, response: {status: 400}});
    const result = addScheduleEntry(7, {day: 0, time: '06:30', temp: 40});
    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({status: 400, message: 'Check the schedule time and temperature.'});
});
