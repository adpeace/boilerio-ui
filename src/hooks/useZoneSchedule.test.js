import React from 'react';
import { useZoneSchedule } from './useZoneSchedule';
import { getZoneSchedule, addScheduleEntry, deleteScheduleEntry } from '../api/boilerio';
import { ApiError } from '../api/client';
import { createTestView, deferred, settle } from '../testUtils';

jest.mock('../api/boilerio');
const entry = {day: 0, time: '06:30', temp: 21};
let view, current;
function Harness({ zoneId = 1, onChanged, refreshVersion = 0 }) {
    current = useZoneSchedule(zoneId, {onChanged, refreshVersion});
    return null;
}
beforeEach(() => {
    jest.resetAllMocks();
    view = createTestView();
    getZoneSchedule.mockResolvedValue([entry]);
    addScheduleEntry.mockResolvedValue(undefined);
    deleteScheduleEntry.mockResolvedValue(undefined);
});
afterEach(() => view.unmount());

it('fetches for a changed zone, without refetching for a new notification callback', async () => {
    await view.render(<Harness onChanged={() => {}} />);
    await view.render(<Harness onChanged={() => {}} />);
    expect(getZoneSchedule).toHaveBeenCalledTimes(1);
    await view.render(<Harness zoneId={2} onChanged={() => {}} />);
    expect(getZoneSchedule).toHaveBeenCalledTimes(2);
    expect(getZoneSchedule.mock.calls[1][0]).toBe(2);
});

it('keeps entries during an explicit refresh and ignores an older response', async () => {
    await view.render(<Harness />);
    const old = deferred(), latest = deferred();
    getZoneSchedule.mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
    await view.render(<Harness refreshVersion={1} />);
    expect(current.entries).toEqual([entry]);
    expect(current.isRefreshing).toBe(true);
    await view.render(<Harness refreshVersion={2} />);
    const freshEntry = {...entry, temp: 22};
    await settle(() => latest.resolve([freshEntry]));
    await settle(() => old.resolve([{...entry, temp: 10}]));
    expect(current.entries).toEqual([freshEntry]);
    expect(getZoneSchedule.mock.calls[1][1].aborted).toBe(true);
});

it('does not display responses for a previous zone', async () => {
    const old = deferred();
    getZoneSchedule.mockReturnValueOnce(old.promise).mockResolvedValueOnce([{...entry, temp: 22}]);
    await view.render(<Harness zoneId={1} />);
    await view.render(<Harness zoneId={2} />);
    await settle(() => old.resolve([entry]));
    expect(current.entries[0].temp).toBe(22);
    expect(getZoneSchedule.mock.calls[0][1].aborted).toBe(true);
});

it.each([['add', addScheduleEntry], ['delete', deleteScheduleEntry]])(
    'waits for a successful %s before refetching and notifying the dashboard', async (kind, apiOperation) => {
        const onChanged = jest.fn();
        await view.render(<Harness onChanged={onChanged} />);
        const write = deferred();
        apiOperation.mockReturnValueOnce(write.promise);
        let result;
        await settle(() => { result = kind === 'add' ? current.addEntry(entry) : current.deleteEntry(entry); });
        expect(current.isSaving).toBe(true);
        expect(getZoneSchedule).toHaveBeenCalledTimes(1);
        expect(onChanged).not.toHaveBeenCalled();
        await settle(() => write.resolve());
        await expect(result).resolves.toEqual({status: 'saved'});
        expect(getZoneSchedule).toHaveBeenCalledTimes(2);
        expect(onChanged).toHaveBeenCalledTimes(1);
        expect(current.isSaving).toBe(false);
    },
);

it('prevents duplicate submissions even before a rerender', async () => {
    await view.render(<Harness />);
    const write = deferred();
    addScheduleEntry.mockReturnValueOnce(write.promise);
    let duplicate;
    await settle(() => {
        void current.addEntry(entry);
        duplicate = current.addEntry(entry);
    });
    await expect(duplicate).resolves.toEqual({status: 'ignored'});
    expect(addScheduleEntry).toHaveBeenCalledTimes(1);
    await settle(() => write.resolve());
});

it('preserves a committed save when its subsequent refresh fails', async () => {
    const onChanged = jest.fn();
    await view.render(<Harness onChanged={onChanged} />);
    getZoneSchedule.mockRejectedValueOnce(new ApiError('Offline'));
    let result;
    await settle(() => { result = current.addEntry(entry); });
    await expect(result).resolves.toEqual({status: 'saved'});
    expect(current.saveError).toBeNull();
    expect(current.loadError.message).toContain("Saved, but couldn't refresh");
    expect(current.entries).toEqual([entry]);
    expect(onChanged).toHaveBeenCalledTimes(1);
    await settle(() => { void current.refresh(); });
    expect(current.loadError).toBeNull();
});

it('aborts a pending save on zone change without affecting the new zone', async () => {
    const onChanged = jest.fn(), write = deferred();
    await view.render(<Harness onChanged={onChanged} />);
    addScheduleEntry.mockReturnValueOnce(write.promise);
    let result;
    await settle(() => { result = current.addEntry(entry); });
    await view.render(<Harness zoneId={2} onChanged={onChanged} />);
    expect(addScheduleEntry.mock.calls[0][2].aborted).toBe(true);
    await settle(() => write.resolve());
    await expect(result).resolves.toEqual({status: 'ignored'});
    expect(onChanged).not.toHaveBeenCalled();
    expect(current.isSaving).toBe(false);
    expect(getZoneSchedule).toHaveBeenCalledTimes(2);
});

it('aborts on unmount and ignores later request completion', async () => {
    const read = deferred();
    getZoneSchedule.mockReturnValueOnce(read.promise);
    await view.render(<Harness />);
    const signal = getZoneSchedule.mock.calls[0][1];
    view.unmount();
    view = createTestView();
    expect(signal.aborted).toBe(true);
    await settle(() => read.resolve([entry]));
});

it('does not report an old operation as current after an async notification and zone change', async () => {
    const notification = deferred();
    await view.render(<Harness onChanged={() => notification.promise} />);
    let result;
    await settle(() => { result = current.addEntry(entry); });
    await view.render(<Harness zoneId={2} />);
    await settle(() => notification.resolve());
    await expect(result).resolves.toEqual({status: 'ignored'});
});
