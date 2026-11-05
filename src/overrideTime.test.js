import { formatOverrideEnd } from './overrideTime';

const format = (until, now) => formatOverrideEnd(until, 'Europe/London', new Date(now), 'en-GB');

it('keeps the time-only display when the end is on the same local date', () => {
    expect(format('2026-10-24T18:20:00+01:00', '2026-10-24T10:00:00+01:00')).toBe('18:20');
});

it.each([
    ['2026-10-25T00:20:00+01:00', '2026-10-24T23:50:00+01:00', 'Sun 25 Oct, 00:20'],
    ['2026-10-26T18:20:00+00:00', '2026-10-24T10:00:00+01:00', 'Mon 26 Oct, 18:20'],
    ['2026-11-01T18:20:00+00:00', '2026-10-31T10:00:00+00:00', 'Sun 1 Nov, 18:20'],
    ['2027-01-01T18:20:00+00:00', '2026-12-31T10:00:00+00:00', 'Fri, 1 Jan 2027, 18:20'],
    // Compare local calendar dates on either side of the UK clock changes.
    ['2026-03-29T18:20:00+01:00', '2026-03-28T18:20:00+00:00', 'Sun 29 Mar, 18:20'],
    ['2026-10-25T18:20:00+00:00', '2026-10-24T18:20:00+01:00', 'Sun 25 Oct, 18:20'],
])('includes the correct date for %s relative to %s', (until, now, expected) => {
    expect(format(until, now)).toBe(expected);
});

it('omits the date once midnight makes the end date today', () => {
    expect(format('2026-10-25T18:20:00+00:00', '2026-10-24T23:59:00+01:00')).toContain('Sun 25 Oct');
    expect(format('2026-10-25T18:20:00+00:00', '2026-10-25T00:00:00+01:00')).toBe('18:20');
});

it('handles a malformed timestamp without displaying Invalid Date', () => {
    expect(format('invalid', '2026-10-24T10:00:00+01:00')).toBe('unknown time');
});

it('uses the heating calendar when UTC is still on the previous day', () => {
    expect(format('2026-07-02T00:20:00+01:00', '2026-07-01T23:01:00Z')).toBe('00:20');
    expect(format('2026-07-02T00:20:00+01:00', '2026-07-01T22:59:00Z')).toBe('Thu 2 Jul, 00:20');
});

it('formats the configured system zone independently of browser defaults', () => {
    expect(formatOverrideEnd('2026-07-01T11:00:00Z', 'America/New_York',
        new Date('2026-07-01T10:00:00Z'), 'en-GB')).toBe('07:00');
    expect(formatOverrideEnd('2026-07-01T11:00:00Z', 'Europe/London',
        new Date('2026-07-01T10:00:00Z'), 'en-GB')).toBe('12:00');
});

it('rejects missing timezone configuration', () => {
    expect(() => formatOverrideEnd('2026-07-01T11:00:00Z', undefined)).toThrow();
});
