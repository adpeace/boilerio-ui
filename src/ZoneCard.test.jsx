import React from 'react';
import axios from 'axios';
import { act, Simulate } from 'react-dom/test-utils';
import ZoneCard from './ZoneCard';
import { createTestView, deferred, settle } from './testUtils';

vi.mock('axios', () => ({default: {create: vi.fn(() => ({post: vi.fn(), delete: vi.fn()}))}}));
const client = axios.create.mock.results[0].value;
const props = {
    timezone: 'Europe/London', zoneId: 7, name: 'Living room', temp: 18.6, target: 19,
    boilerState: 'On', targetOverride: null,
};
let view, reload;
const input = selector => view.container.querySelector(selector);
const button = text => [...view.container.querySelectorAll('button')].find(b => b.textContent === text);
const submit = () => settle(() => Simulate.submit(input('form')));
const fill = (duration = '2', temperature = '19.5') => settle(() => {
    Simulate.change(input('#override-temperature-7'), {target: {value: temperature}});
    Simulate.change(input('#override-duration-7'), {target: {value: duration}});
});
const chooseUnit = value => settle(() => Simulate.change(input('#override-unit-7'), {target: {value}}));

beforeEach(() => {
    client.post.mockReset().mockResolvedValue({});
    client.delete.mockReset().mockResolvedValue({});
    reload = vi.fn();
    view = createTestView();
});
afterEach(() => {
    view.unmount();
    vi.useRealTimers();
});

async function openForm() {
    await view.render(<ZoneCard {...props} reload={reload} />);
    await settle(() => Simulate.click(button('Override')));
}

it.each(['hours', 'days'])('submits %s using the existing API contract and closes on success', async unit => {
    await openForm();
    expect(input('#override-unit-7').value).toBe('hours');
    await fill();
    if (unit === 'days') await chooseUnit(unit);
    await submit();
    expect(client.post).toHaveBeenCalledTimes(1);
    const [url, form] = client.post.mock.calls[0];
    expect(url).toBe('api/zones/7/override');
    expect(Object.fromEntries(form.entries())).toEqual({temp: '19.5', [unit]: '2'});
    expect(reload).toHaveBeenCalledTimes(1);
    expect(button('Override')).toBeDefined();
});

it('preserves the number when switching units and normalizes numeric notation for the integer API', async () => {
    await openForm();
    await fill('2e1');
    await chooseUnit('days');
    expect(input('#override-duration-7').value).toBe('2e1');
    await chooseUnit('hours');
    expect(input('#override-duration-7').value).toBe('2e1');
    await submit();
    expect(client.post.mock.calls[0][1].get('hours')).toBe('20');
});

it.each(['', '0', '-1', '1.5', 'Infinity'])('rejects invalid duration %s without posting', async duration => {
    await openForm();
    await fill(duration);
    await submit();
    expect(view.container.textContent).toContain('Enter a positive whole number');
    expect(client.post).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
});

it.each(['', 'Infinity'])('rejects invalid temperature %s without posting', async temperature => {
    await openForm();
    await fill('2', temperature);
    await submit();
    expect(view.container.textContent).toContain('Enter a valid target temperature');
    expect(client.post).not.toHaveBeenCalled();
});

it('disables the form while saving and prevents duplicate submissions', async () => {
    await openForm();
    await fill();
    const write = deferred();
    client.post.mockReturnValueOnce(write.promise);
    await submit();
    expect(button('Saving…').disabled).toBe(true);
    expect(input('#override-temperature-7').disabled).toBe(true);
    expect(input('#override-duration-7').disabled).toBe(true);
    expect(input('#override-unit-7').disabled).toBe(true);
    await submit();
    expect(client.post).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
    await settle(() => write.resolve({}));
    expect(reload).toHaveBeenCalledTimes(1);
});

it('retains the draft and selected unit on failure and allows retry', async () => {
    await openForm();
    await fill();
    await chooseUnit('days');
    client.post.mockRejectedValueOnce(new Error('Offline'));
    await submit();
    expect(input('[role="alert"]').textContent).toContain("Couldn't set override");
    expect(input('#override-temperature-7').value).toBe('19.5');
    expect(input('#override-duration-7').value).toBe('2');
    expect(input('#override-unit-7').value).toBe('days');
    expect(button('Set').disabled).toBe(false);
    expect(button('Cancel')).toBeDefined();
    expect(reload).not.toHaveBeenCalled();
    await submit();
    expect(input('[role="alert"]')).toBeNull();
    expect(reload).toHaveBeenCalledTimes(1);
});

it('updates the active expiry at midnight and after returning to the app', async () => {
    // Leave setImmediate real: jsdom uses it internally.
    vi.useFakeTimers({toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
        'requestAnimationFrame', 'cancelAnimationFrame']});
    vi.setSystemTime(new Date('2026-10-24T22:59:59Z'));
    await view.render(<ZoneCard {...props} reload={reload}
        targetOverride={{temp: 19, until: '2026-10-25T18:20:00+00:00'}} />);
    const end = new Date('2026-10-25T18:20:00+00:00');
    const date = end.toLocaleDateString([], {timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short'});
    const time = end.toLocaleTimeString([], {timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit'});
    expect(input('time').textContent).toBe(`${date}, ${time}`);
    expect(input('time').getAttribute('datetime')).toBe('2026-10-25T18:20:00+00:00');
    act(() => { vi.advanceTimersByTime(1020); });
    expect(input('time').textContent).toBe(time);
    // A suspended tab can miss the timer; focus must also recheck the local day.
    vi.setSystemTime(new Date('2026-10-24T22:59:00Z'));
    await settle(() => window.dispatchEvent(new Event('focus')));
    expect(input('time').textContent).toBe(`${date}, ${time}`);
    vi.setSystemTime(new Date('2026-10-24T23:01:00Z'));
    await settle(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(input('time').textContent).toBe(time);
});
