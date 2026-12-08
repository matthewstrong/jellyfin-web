import addDays from 'date-fns/addDays';
import addHours from 'date-fns/addHours';

/** The expiration choices offered when creating or editing a share link. */
export enum ShareLinkExpiration {
    /** Keep the current expiration date of an existing link. */
    Current = 'current',
    OneHour = '1h',
    OneDay = '1d',
    OneWeek = '7d',
    OneMonth = '30d',
    ThreeMonths = '90d',
    Never = 'never'
}

const EXPIRATION_DAYS: Partial<Record<ShareLinkExpiration, number>> = {
    [ShareLinkExpiration.OneHour]: 1 / 24,
    [ShareLinkExpiration.OneDay]: 1,
    [ShareLinkExpiration.OneWeek]: 7,
    [ShareLinkExpiration.OneMonth]: 30,
    [ShareLinkExpiration.ThreeMonths]: 90
};

export const EXPIRATION_LABELS: Record<ShareLinkExpiration, string> = {
    [ShareLinkExpiration.Current]: 'ShareLinkExpirationCurrent',
    [ShareLinkExpiration.OneHour]: 'ShareLinkExpirationOneHour',
    [ShareLinkExpiration.OneDay]: 'ShareLinkExpirationOneDay',
    [ShareLinkExpiration.OneWeek]: 'ShareLinkExpirationOneWeek',
    [ShareLinkExpiration.OneMonth]: 'ShareLinkExpirationOneMonth',
    [ShareLinkExpiration.ThreeMonths]: 'ShareLinkExpirationThreeMonths',
    [ShareLinkExpiration.Never]: 'Never'
};

/**
 * Gets the expiration choices allowed by the server.
 * @param maxLifetimeDays The maximum lifetime of a share link in days, or 0 for no limit.
 * @param includeCurrent Whether to offer keeping the current expiration date.
 */
export const getExpirationOptions = (maxLifetimeDays: number, includeCurrent: boolean) => {
    const options = Object.values(ShareLinkExpiration).filter(option => {
        if (option === ShareLinkExpiration.Current) return includeCurrent;
        if (option === ShareLinkExpiration.Never) return maxLifetimeDays <= 0;
        return maxLifetimeDays <= 0 || (EXPIRATION_DAYS[option] ?? 0) <= maxLifetimeDays;
    });

    // Always offer the longest lifetime the server allows, even if it is not one of the presets.
    if (maxLifetimeDays > 0 && !options.some(option => EXPIRATION_DAYS[option] === maxLifetimeDays)) {
        options.push(`${maxLifetimeDays}d` as ShareLinkExpiration);
    }

    return options;
};

/** Gets the default expiration for a new share link. */
export const getDefaultExpiration = (maxLifetimeDays: number) => (
    maxLifetimeDays <= 0 || maxLifetimeDays >= 7 ? ShareLinkExpiration.OneWeek : ShareLinkExpiration.OneDay
);

/** Gets the number of days of an expiration choice, or undefined if it never expires. */
const getExpirationDays = (expiration: ShareLinkExpiration) => (
    EXPIRATION_DAYS[expiration] ?? (/^\d+d$/.test(expiration) ? parseInt(expiration, 10) : undefined)
);

/**
 * Gets the expiration date to send to the server.
 * @returns An ISO date, null for no expiration, or undefined to keep the current expiration.
 */
export const toExpirationDate = (expiration: ShareLinkExpiration, now = new Date()): string | null | undefined => {
    if (expiration === ShareLinkExpiration.Current) return undefined;

    const days = getExpirationDays(expiration);
    if (days === undefined) return null;

    return (days < 1 ? addHours(now, Math.round(days * 24)) : addDays(now, days)).toISOString();
};

/** Gets the label of an expiration choice, including choices that are not presets. */
export const getExpirationLabel = (expiration: ShareLinkExpiration): [ key: string, ...args: (string | number)[] ] => {
    const label = EXPIRATION_LABELS[expiration] as string | undefined;
    if (label) return [ label ];

    return [ 'ShareLinkExpirationDays', getExpirationDays(expiration) ?? 0 ];
};
