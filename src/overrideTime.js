// All instants carry offsets; calendar dates always belong to the heating system.
function calendarDate(instant, timeZone) {
    const parts = new Intl.DateTimeFormat('en', {
        timeZone, calendar: 'gregory', numberingSystem: 'latn',
        year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(instant);
    return Object.fromEntries(parts.map(({type, value}) => [type, value]));
}

export function formatOverrideEnd(until, timeZone, now = new Date(), locales = []) {
    if (!timeZone) throw new Error('Heating timezone is required');
    const end = new Date(until);
    if (Number.isNaN(end.getTime())) return 'unknown time';

    const options = {timeZone, hour: '2-digit', minute: '2-digit'};
    const time = end.toLocaleTimeString(locales, options);
    const endDate = calendarDate(end, timeZone);
    const today = calendarDate(now, timeZone);
    const sameYear = endDate.year === today.year;
    if (sameYear && endDate.month === today.month && endDate.day === today.day) return time;

    const date = end.toLocaleDateString(locales, {
        timeZone, weekday: 'short', day: 'numeric', month: 'short',
        ...(sameYear ? {} : {year: 'numeric'}),
    });
    return `${date}, ${time}`;
}
