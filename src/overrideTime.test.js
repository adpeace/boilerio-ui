import { formatOverrideEnd } from './overrideTime';

const format = (until, now) => formatOverrideEnd(until, new Date(now), 'en-GB');

it('keeps the time-only display when the end is on the same local date', () => {
    expect(format('2026-10-24T18:20', '2026-10-24T10:00')).toBe('18:20');
});

it.each([
    ['2026-10-25T00:20', '2026-10-24T23:50', 'Sun 25 Oct, 00:20'],
    ['2026-10-26T18:20', '2026-10-24T10:00', 'Mon 26 Oct, 18:20'],
    ['2026-11-01T18:20', '2026-10-31T10:00', 'Sun 1 Nov, 18:20'],
    ['2027-01-01T18:20', '2026-12-31T10:00', 'Fri, 1 Jan 2027, 18:20'],
    // Compare local calendar dates on either side of the UK clock changes.
    ['2026-03-29T18:20', '2026-03-28T18:20', 'Sun 29 Mar, 18:20'],
    ['2026-10-25T18:20', '2026-10-24T18:20', 'Sun 25 Oct, 18:20'],
])('includes the correct date for %s relative to %s', (until, now, expected) => {
    expect(format(until, now)).toBe(expected);
});

it('omits the date once midnight makes the end date today', () => {
    expect(format('2026-10-25T18:20', '2026-10-24T23:59')).toContain('Sun 25 Oct');
    expect(format('2026-10-25T18:20', '2026-10-25T00:00')).toBe('18:20');
});

it('handles a malformed timestamp without displaying Invalid Date', () => {
    expect(format('invalid', '2026-10-24T10:00')).toBe('unknown time');
});
