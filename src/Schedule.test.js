import React from 'react';
import { Simulate } from 'react-dom/test-utils';
import Schedule from './Schedule';
import { getZoneSchedule, addScheduleEntry, deleteScheduleEntry } from './api/boilerio';
import { ApiError } from './api/client';
import { createTestView, deferred, settle } from './testUtils';

jest.mock('./api/boilerio');
const entry = {day: 0, time: '06:30', temp: 21};
let view, onChanged;
const input = selector => view.container.querySelector(selector);
const submit = () => settle(() => Simulate.submit(input('form')));
const fill = async () => {
    await settle(() => {
        Simulate.change(input('#schedule-time-1'), {target: {value: '06:30'}});
        Simulate.change(input('#schedule-temperature-1'), {target: {value: '21.5'}});
    });
};
beforeEach(() => {
    jest.resetAllMocks();
    view = createTestView();
    onChanged = jest.fn();
    getZoneSchedule.mockResolvedValue([entry]);
    addScheduleEntry.mockResolvedValue(undefined);
    deleteScheduleEntry.mockResolvedValue(undefined);
});
afterEach(() => view.unmount());

it('disables actions while saving, then displays the confirmed entry and clears the draft', async () => {
    await view.render(<Schedule timezone="Europe/London" zoneId={1} name="Living room" onChanged={onChanged} />);
    await fill();
    const write = deferred();
    addScheduleEntry.mockReturnValueOnce(write.promise);
    getZoneSchedule.mockResolvedValueOnce([entry, {...entry, time: '07:00', temp: 21.5}]);
    await submit();
    expect(addScheduleEntry).toHaveBeenCalledWith(1, {...entry, temp: 21.5}, expect.anything());
    expect(input('button[aria-label="Add schedule entry"]').disabled).toBe(true);
    expect(input('button[aria-label="Delete 06:30 entry"]').disabled).toBe(true);
    expect(input('#schedule-temperature-1').value).toBe('21.5');
    expect(onChanged).not.toHaveBeenCalled();
    await settle(() => write.resolve());
    expect(view.container.textContent).toContain('07:00');
    expect(input('#schedule-temperature-1').value).toBe('');
    expect(onChanged).toHaveBeenCalledTimes(1);
});

it('retains the draft and shows a save error without refetching on failure', async () => {
    await view.render(<Schedule timezone="Europe/London" zoneId={1} name="Living room" onChanged={onChanged} />);
    await fill();
    addScheduleEntry.mockRejectedValueOnce(new ApiError('Connection lost'));
    await submit();
    expect(view.container.textContent).toContain("Couldn't save schedule. Connection lost");
    expect(input('#schedule-temperature-1').value).toBe('21.5');
    expect(input('#schedule-time-1').value).toContain('06:30');
    expect(getZoneSchedule).toHaveBeenCalledTimes(1);
    expect(onChanged).not.toHaveBeenCalled();
    await submit();
    expect(view.container.textContent).not.toContain('Connection lost');
});

it('keeps an entry visible until deletion succeeds and reports a rejected delete', async () => {
    await view.render(<Schedule timezone="Europe/London" zoneId={1} name="Living room" onChanged={onChanged} />);
    const write = deferred();
    deleteScheduleEntry.mockReturnValueOnce(write.promise);
    await settle(() => Simulate.click(input('button[aria-label="Delete 06:30 entry"]')));
    expect(view.container.textContent).toContain('06:30');
    await settle(() => write.reject(new ApiError('Offline')));
    expect(view.container.textContent).toContain("Couldn't save schedule. Offline");
    expect(view.container.textContent).toContain('06:30');
    expect(onChanged).not.toHaveBeenCalled();
    getZoneSchedule.mockResolvedValueOnce([]);
    await settle(() => Simulate.click(input('button[aria-label="Delete 06:30 entry"]')));
    expect(input('button[aria-label="Delete 06:30 entry"]')).toBeNull();
    expect(onChanged).toHaveBeenCalledTimes(1);
});

it('offers retry after a failed load and clears the error after recovery', async () => {
    getZoneSchedule.mockRejectedValueOnce(new ApiError('Offline'));
    await view.render(<Schedule timezone="Europe/London" zoneId={1} name="Living room" />);
    expect(view.container.textContent).toContain('Offline');
    await settle(() => Simulate.click([...view.container.querySelectorAll('button')]
        .find(button => button.textContent === 'Retry')));
    expect(view.container.textContent).not.toContain('Offline');
    expect(view.container.textContent).toContain('06:30');
});

it('rejects a cleared time and an out-of-range temperature before sending a write', async () => {
    await view.render(<Schedule timezone="Europe/London" zoneId={1} name="Living room" />);
    await fill();
    await settle(() => Simulate.change(input('#schedule-time-1'), {target: {value: ''}}));
    await submit();
    expect(view.container.textContent).toContain('Enter a valid time');
    expect(addScheduleEntry).not.toHaveBeenCalled();
    await fill();
    await settle(() => Simulate.change(input('#schedule-temperature-1'), {target: {value: '35'}}));
    await submit();
    expect(view.container.textContent).toContain('below, 35°C');
    expect(addScheduleEntry).not.toHaveBeenCalled();
});

it('preserves keyboard focus when switching weekdays', async () => {
    await view.render(<Schedule timezone="Europe/London" zoneId={1} name="Living room" />);
    const tuesday = view.container.querySelectorAll('[role="tab"]')[1];
    tuesday.focus();
    await settle(() => Simulate.click(tuesday));
    expect(document.activeElement).toBe(tuesday);
    expect(tuesday.getAttribute('aria-selected')).toBe('true');
});

it('keeps the schedule and draft in place while refreshing in the card header', async () => {
    await view.render(<Schedule timezone="Europe/London" zoneId={1} name="Living room" refreshVersion={0} />);
    await fill();
    const table = input('table');
    const headerSlot = input('.MuiCardHeader-action');
    expect(headerSlot).not.toBeNull();
    expect(input('[role="progressbar"]')).toBeNull();
    const refresh = deferred();
    getZoneSchedule.mockReturnValueOnce(refresh.promise);
    await view.render(<Schedule timezone="Europe/London" zoneId={1} name="Living room" refreshVersion={1} />);
    const spinner = input('[role="progressbar"]');
    expect(headerSlot.contains(spinner)).toBe(true);
    expect(spinner.getAttribute('aria-label')).toBe('Refreshing Living room schedule');
    expect(input('table')).toBe(table);
    expect(view.container.textContent).toContain('06:30');
    expect(view.container.textContent).not.toContain('Refreshing schedule');
    expect(input('#schedule-temperature-1').value).toBe('21.5');
    await settle(() => refresh.resolve([entry]));
    expect(input('[role="progressbar"]')).toBeNull();
    expect(input('.MuiCardHeader-action')).toBe(headerSlot);
    expect(input('table')).toBe(table);
});
