import { describe, expect, it } from 'vitest';

import {
    ShareLinkExpiration,
    getDefaultExpiration,
    getExpirationLabel,
    getExpirationOptions,
    toExpirationDate
} from './expiration';

describe('getExpirationOptions', () => {
    it('offers every preset and never expiring when there is no maximum lifetime', () => {
        expect(getExpirationOptions(0, false)).toEqual([
            ShareLinkExpiration.OneHour,
            ShareLinkExpiration.OneDay,
            ShareLinkExpiration.OneWeek,
            ShareLinkExpiration.OneMonth,
            ShareLinkExpiration.ThreeMonths,
            ShareLinkExpiration.Never
        ]);
    });

    it('only offers presets within the maximum lifetime', () => {
        expect(getExpirationOptions(30, false)).toEqual([
            ShareLinkExpiration.OneHour,
            ShareLinkExpiration.OneDay,
            ShareLinkExpiration.OneWeek,
            ShareLinkExpiration.OneMonth
        ]);
    });

    it('adds the maximum lifetime when it is not a preset', () => {
        expect(getExpirationOptions(14, false)).toEqual([
            ShareLinkExpiration.OneHour,
            ShareLinkExpiration.OneDay,
            ShareLinkExpiration.OneWeek,
            '14d'
        ]);
    });

    it('offers keeping the current expiration when editing', () => {
        expect(getExpirationOptions(30, true)[0]).toBe(ShareLinkExpiration.Current);
    });
});

describe('getDefaultExpiration', () => {
    it('defaults to a week when allowed', () => {
        expect(getDefaultExpiration(0)).toBe(ShareLinkExpiration.OneWeek);
        expect(getDefaultExpiration(30)).toBe(ShareLinkExpiration.OneWeek);
    });

    it('defaults to a day when links must expire sooner', () => {
        expect(getDefaultExpiration(3)).toBe(ShareLinkExpiration.OneDay);
    });
});

describe('toExpirationDate', () => {
    const now = new Date('2026-01-01T12:00:00Z');

    it('adds the chosen time', () => {
        expect(toExpirationDate(ShareLinkExpiration.OneHour, now)).toBe('2026-01-01T13:00:00.000Z');
        expect(toExpirationDate(ShareLinkExpiration.OneWeek, now)).toBe('2026-01-08T12:00:00.000Z');
        expect(toExpirationDate('14d' as ShareLinkExpiration, now)).toBe('2026-01-15T12:00:00.000Z');
    });

    it('returns null for links that never expire and undefined to keep the current date', () => {
        expect(toExpirationDate(ShareLinkExpiration.Never, now)).toBeNull();
        expect(toExpirationDate(ShareLinkExpiration.Current, now)).toBeUndefined();
    });
});

describe('getExpirationLabel', () => {
    it('labels presets and other lifetimes', () => {
        expect(getExpirationLabel(ShareLinkExpiration.OneDay)).toEqual([ 'ShareLinkExpirationOneDay' ]);
        expect(getExpirationLabel('14d' as ShareLinkExpiration)).toEqual([ 'ShareLinkExpirationDays', 14 ]);
    });
});
