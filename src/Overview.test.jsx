import React from 'react';
import { Simulate } from 'react-dom/test-utils';
import { Overview } from './Overview';
import { getSummary, getZoneSchedule, addScheduleEntry, getSystemConfig } from './api/boilerio';
import { createTestView, settle, deferred } from './testUtils';

vi.mock('./api/boilerio');
vi.mock('./ZoneCard', () => ({default: () => null}));
vi.mock('./Sensors', () => ({default: () => null}));
const zone = {
    zone_id: 1, name: 'Living room', target: 21, target_override: null,
    reported_state: {current_temp: 20, time_to_target: null, state: 'On'},
};
let view;
beforeEach(() => {
    vi.resetAllMocks();
    view = createTestView();
    getSystemConfig.mockResolvedValue({timezone: 'Europe/London'});
    getSummary.mockResolvedValue({zones: [zone]});
    getZoneSchedule.mockResolvedValue([]);
    addScheduleEntry.mockResolvedValue(undefined);
});
afterEach(() => view.unmount());

it('loads schedules on demand and refreshes the dashboard once after saving', async () => {
    await view.render(<Overview refresh={0} reload={() => {}} />);
    expect(getSummary).toHaveBeenCalledTimes(1);
    expect(getZoneSchedule).not.toHaveBeenCalled();
    await settle(() => Simulate.click([...view.container.querySelectorAll('button')]
        .find(button => button.textContent === 'Schedule')));
    expect(getZoneSchedule).toHaveBeenCalledTimes(1);

    // An unrelated parent rerender with a new reload callback must not fetch again.
    await view.render(<Overview refresh={0} reload={() => {}} />);
    expect(getZoneSchedule).toHaveBeenCalledTimes(1);

    // Saving a schedule entry should call the API and refresh the dashboard once.
    await settle(() => {
        Simulate.change(view.container.querySelector('#schedule-time-1'), {target: {value: '06:30'}});
        Simulate.change(view.container.querySelector('#schedule-temperature-1'), {target: {value: '21'}});
    });
    await settle(() => Simulate.submit(view.container.querySelector('form')));
    expect(addScheduleEntry).toHaveBeenCalledTimes(1);
    expect(getSummary).toHaveBeenCalledTimes(2);
    expect(getZoneSchedule).toHaveBeenCalledTimes(2);

    // Forcing a refresh should update the dashboard and reload the schedule.
    await view.render(<Overview refresh={1} reload={() => {}} />);
    expect(getSummary).toHaveBeenCalledTimes(3);
    expect(getZoneSchedule).toHaveBeenCalledTimes(3);
});

it('waits for the system timezone and blocks controls if configuration fails', async () => {
    const config = deferred();
    getSystemConfig.mockReturnValueOnce(config.promise);
    await view.render(<Overview refresh={0} reload={() => {}} />);
    expect(view.container.querySelector('[aria-label="Loading heating timezone"]')).not.toBeNull();
    expect(view.container.textContent).not.toContain('Schedule');
    await settle(() => config.reject(new Error('Offline')));
    expect(view.container.textContent).toContain("Couldn't load the heating timezone");
    expect(view.container.textContent).not.toContain('Schedule');
    await view.render(<Overview refresh={1} reload={() => {}} />);
    expect(view.container.textContent).toContain('Schedule');
});
