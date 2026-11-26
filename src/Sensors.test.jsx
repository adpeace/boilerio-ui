import React from 'react';
import { act } from 'react-dom/test-utils';
import axios from 'axios';
import SensorsCard from './Sensors';
import { createTestView, settle } from './testUtils';

vi.mock('axios', () => ({default: {create: vi.fn(() => ({get: vi.fn()}))}}));
const client = axios.create.mock.results[0].value;
const now = new Date('2026-07-01T12:00:00Z');
let view, readings, batteryStatus;
const warnings = () => view.container.querySelectorAll('[role="img"]');

beforeEach(() => {
    // Leave setImmediate real: jsdom uses it internally.
    vi.useFakeTimers({toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
        'requestAnimationFrame', 'cancelAnimationFrame']});
    vi.setSystemTime(now);
    client.get.mockReset();
    readings = [{metric_type: 'temperature', value: 19.42, when: now.toISOString()},
                {metric_type: 'humidity', value: 48, when: now.toISOString()}];
    batteryStatus = 'unknown';
    client.get.mockImplementation(() => Promise.resolve({data: [{
        sensor_id: 1,
        name: 'Living room',
        readings: Object.fromEntries(readings.map(({metric_type, ...reading}) => [metric_type, reading])),
        state: {battery: batteryStatus},
    }]}));
    view = createTestView();
});
afterEach(() => {
    view.unmount();
    vi.useRealTimers();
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
    expect(row.cells[1].querySelector('[role="img"]') !== null).toBe(stale);
    expect(row.cells[2].querySelector('svg')).toBeNull();
});

it('checks humidity independently of temperature', async () => {
    readings[1].when = '2026-07-01T11:29:00Z';
    await view.render(<SensorsCard refresh={0} />);
    const row = view.container.querySelector('tbody tr');
    expect(row.cells[1].querySelector('svg')).toBeNull();
    expect(row.cells[2].querySelector('[role="img"]')).not.toBeNull();
    const warning = warnings()[0];
    expect(warning.getAttribute('aria-label')).toBe('Last reading received 31 minutes ago');
    expect(warning.tabIndex).toBe(0);
    expect(warning.hasAttribute('title')).toBe(false);
    expect(warning.querySelector('title')).toBeNull();
    warning.getBoundingClientRect = () => ({top: 10, left: 10, bottom: 30, right: 30, width: 20, height: 20});
    await settle(() => warning.dispatchEvent(new MouseEvent('mouseover', {bubbles: true})));
    await settle(() => vi.advanceTimersByTime(200));
    const tooltips = document.querySelectorAll('[role="tooltip"]');
    expect(tooltips).toHaveLength(1);
    expect(tooltips[0].textContent).toBe('Last reading received 31 minutes ago');
    expect(warning.hasAttribute('title')).toBe(false);
    await settle(() => warning.dispatchEvent(new MouseEvent('mouseout', {bubbles: true})));
    await settle(() => vi.advanceTimersByTime(1));
    await settle(() => vi.advanceTimersByTime(1000));
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
});

it('marks a reading stale as time passes while the page stays open', async () => {
    readings[0].when = '2026-07-01T11:30:30Z';
    await view.render(<SensorsCard refresh={0} />);
    expect(warnings()).toHaveLength(0);
    act(() => vi.advanceTimersByTime(60000));
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0].getAttribute('aria-label')).toBe('Last reading received 31 minutes ago');
    act(() => vi.advanceTimersByTime(60000));
    expect(warnings()[0].getAttribute('aria-label')).toBe('Last reading received 32 minutes ago');
});

it.each(['focus', 'visibilitychange'])('rechecks age on %s after time spent away', async event => {
    await view.render(<SensorsCard refresh={0} />);
    vi.setSystemTime(new Date('2026-07-01T12:31:00Z'));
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
    const removeFocus = vi.spyOn(window, 'removeEventListener');
    const removeVisibility = vi.spyOn(document, 'removeEventListener');
    await view.render(<SensorsCard refresh={0} />);
    await view.render(null);
    expect(vi.getTimerCount()).toBe(0);
    expect(removeFocus).toHaveBeenCalledWith('focus', expect.any(Function));
    expect(removeVisibility).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    removeFocus.mockRestore();
    removeVisibility.mockRestore();
});

it('shows a low battery icon next to the sensor name with voltage in one tooltip', async () => {
    readings.push({metric_type: 'battery_voltage', value: 1.2, when: now.toISOString()});
    batteryStatus = 'low';
    await view.render(<SensorsCard refresh={0} />);
    const row = view.container.querySelector('tbody tr');
    expect(row.cells).toHaveLength(3);
    expect(row.cells[0].textContent).toBe('Living room');
    const warning = row.cells[0].querySelector('[role="img"]');
    expect(warning).not.toBeNull();
    expect(warning.getAttribute('aria-label')).toContain('Low battery: 1.2 V');
    expect(warning.tabIndex).toBe(0);
    expect(warning.hasAttribute('title')).toBe(false);
    expect(warning.querySelector('title')).toBeNull();

    warning.getBoundingClientRect = () => ({top: 10, left: 10, bottom: 30, right: 30, width: 20, height: 20});
    await settle(() => warning.dispatchEvent(new MouseEvent('mouseover', {bubbles: true})));
    await settle(() => vi.advanceTimersByTime(200));
    const tooltips = document.querySelectorAll('[role="tooltip"]');
    expect(tooltips).toHaveLength(1);
    expect(tooltips[0].textContent).toContain('Low battery: 1.2 V');
    await settle(() => warning.dispatchEvent(new MouseEvent('mouseout', {bubbles: true})));
    await settle(() => vi.advanceTimersByTime(1));
    await settle(() => vi.advanceTimersByTime(1000));

    batteryStatus = 'ok';
    readings[2].value = 2.5;
    await view.render(<SensorsCard refresh={1} />);
    expect(view.container.querySelector('tbody tr').cells[0].querySelector('[role="img"]')).toBeNull();
});

it.each(['ok', 'unknown', undefined])('hides the battery icon for a %s battery status', async status => {
    readings.push({metric_type: 'battery_voltage', value: 1.2, when: now.toISOString()});
    batteryStatus = status;
    await view.render(<SensorsCard refresh={0} />);
    expect(view.container.querySelector('tbody tr').cells[0].querySelector('[role="img"]')).toBeNull();
});
