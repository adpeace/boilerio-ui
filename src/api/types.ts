export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface ScheduleEntry {
    day: Weekday;
    time: string;
    temp: number;
}

export type ScheduleEntryKey = Pick<ScheduleEntry, 'day' | 'time'>;

export interface ZoneSummary {
    zone_id: number;
    name: string;
    target: number | null;
    target_override: { temp: number; until: string } | null;
    reported_state: {
        current_temp: number | null;
        time_to_target: number | null;
        state: string | null;
    };
}

export interface Summary {
    zones: ZoneSummary[];
}

export interface SystemConfig {
    timezone: string;
}
