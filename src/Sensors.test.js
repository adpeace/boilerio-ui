import React from 'react';
import { act } from 'react-dom/test-utils';
import axios from 'axios';
import SensorsCard from './Sensors';
import { createTestView, settle } from './testUtils';

jest.mock('axios', () => ({create: jest.fn(() => ({get: jest.fn()}))}));
const client = axios.create.mock.results[0].value;
const now = new Date('2026-07-01T12:00:00Z');
let view, readings;
const warnings = () => view.container.querySelectorAll('svg[role="img"]');

beforeEach(() => {
    jest.useFakeTimers('modern');
    jest.setSystemTime(now);
    client.get.mockReset();
    readings = [{metric_type: 'temperature', value: 19.42, when: now.toISOString()},
                {metric_type: 'humidity', value: 48, when: now.toISOString()}];
    client.get.mockImplementation(() => Promise.resolve({data: [{
        sensor_id: 1,
        name: 'Living room',
        readings: Object.fromEntries(readings.map(({metric_type, ...reading}) => [metric_type, reading])),
    }]}));
    view = createTestView();
});
afterEach(() => {
    view.unmount();
    jest.useRealTimers();
});

it('fetches all sensors and readings in one summary request per refresh', async () => {
    client.get.mockResolvedValue({data: [
        {sensor_id: 1, name: 'Living room', readings: {
            temperature: {value: 19.42, when: now.toISOString()},
            humidity: {value: 48, when: now.toISOString()},
        }},
        {sensor_id: 2, name: 'Bedroom', readings: {
            temperature: {value: 0, when: now.toISOString()},
        }},
        {sensor_id: 3, name: 'Kitchen', readings: {}},
    ]});
    await view.render(<SensorsCard refresh={0} />);
    expect(client.get).toHaveBeenCalledTimes(1);
    expect(client.get).toHaveBeenLastCalledWith('api/sensor/summary');
    const rows = view.container.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(3);
    expect(rows[0].cells[1].textContent).toBe('19.4°C');
    expect(rows[1].cells[0].textContent).toBe('Bedroom');
    expect(rows[1].cells[1].textContent).toBe('0°C');
    expect(rows[1].cells[2].textContent).toBe('---%');
    expect(rows[2].cells[1].textContent).toBe('---°C');

    await view.render(<SensorsCard refresh={1} />);
    expect(client.get).toHaveBeenCalledTimes(2);
    expect(client.get).toHaveBeenLastCalledWith('api/sensor/summary');
});

it.each([
    ['2026-07-01T12:30:00.001+01:00', false],
    ['2026-07-01T12:30:00.000+01:00', false],
    ['2026-07-01T12:29:59.999+01:00', true],
])('uses the reading instant and a strict 30-minute boundary for %s', async (when, stale) => {
    readings[0].when = when;
    await view.render(<SensorsCard refresh={0} />);
    const row = view.container.querySelector('tbody tr');
    expect(row.cells[1].textContent).toContain('19.4°C');
    expect(row.cells[1].querySelector('svg[role="img"]') !== null).toBe(stale);
    expect(row.cells[2].querySelector('svg')).toBeNull();
});

it('checks humidity independently of temperature', async () => {
    readings[1].when = '2026-07-01T11:29:00Z';
    await view.render(<SensorsCard refresh={0} />);
    const row = view.container.querySelector('tbody tr');
    expect(row.cells[1].querySelector('svg')).toBeNull();
    expect(row.cells[2].querySelector('svg[role="img"]')).not.toBeNull();
    expect(warnings()[0].textContent).toContain('Reading more than 30 minutes old');
});

it('marks a reading stale as time passes while the page stays open', async () => {
    readings[0].when = '2026-07-01T11:30:30Z';
    await view.render(<SensorsCard refresh={0} />);
    expect(warnings()).toHaveLength(0);
    act(() => jest.advanceTimersByTime(60000));
    expect(warnings()).toHaveLength(1);
});

it.each(['focus', 'visibilitychange'])('rechecks age on %s after time spent away', async event => {
    await view.render(<SensorsCard refresh={0} />);
    jest.setSystemTime(new Date('2026-07-01T12:31:00Z'));
    const target = event === 'focus' ? window : document;
    await settle(() => target.dispatchEvent(new Event(event)));
    expect(warnings()).toHaveLength(2);
});

it('clears the warning when refresh returns a recent reading with the same value', async () => {
    readings[0].when = '2026-07-01T11:29:00Z';
    await view.render(<SensorsCard refresh={0} />);
    expect(warnings()).toHaveLength(1);
    readings = readings.map(reading => ({...reading, when: now.toISOString()}));
    await view.render(<SensorsCard refresh={1} />);
    expect(warnings()).toHaveLength(0);
    expect(view.container.querySelector('tbody tr').cells[1].textContent).toBe('19.4°C');
});

it('preserves placeholders for sensors without readings', async () => {
    readings = [];
    await view.render(<SensorsCard refresh={0} />);
    const row = view.container.querySelector('tbody tr');
    expect(row.cells[1].textContent).toBe('---°C');
    expect(row.cells[2].textContent).toBe('---%');
    expect(warnings()).toHaveLength(0);
});

it('cleans up the age timer and listeners when unmounted', async () => {
    const removeFocus = jest.spyOn(window, 'removeEventListener');
    const removeVisibility = jest.spyOn(document, 'removeEventListener');
    await view.render(<SensorsCard refresh={0} />);
    await view.render(null);
    expect(jest.getTimerCount()).toBe(0);
    expect(removeFocus).toHaveBeenCalledWith('focus', expect.any(Function));
    expect(removeVisibility).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    removeFocus.mockRestore();
    removeVisibility.mockRestore();
});
