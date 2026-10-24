// The API supplies local timestamps without an offset. Keep the same local-time
// interpretation for both the day comparison and the displayed date and time.
export function formatOverrideEnd(until, now = new Date(), locales = []) {
    const end = new Date(until);
    if (Number.isNaN(end.getTime())) return 'unknown time';

    const time = end.toLocaleTimeString(locales, {hour: '2-digit', minute: '2-digit'});
    const sameYear = end.getFullYear() === now.getFullYear();
    const sameDay = sameYear && end.getMonth() === now.getMonth()
        && end.getDate() === now.getDate();
    if (sameDay) return time;

    const date = end.toLocaleDateString(locales, {
        weekday: 'short', day: 'numeric', month: 'short',
        ...(sameYear ? {} : {year: 'numeric'}),
    });
    return `${date}, ${time}`;
}
