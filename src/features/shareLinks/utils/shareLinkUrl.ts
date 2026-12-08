import type { Api } from '@jellyfin/sdk';

/** The route of the page recipients open. Keep in sync with the share app routes. */
export const SHARE_ROUTE_PATH = 'share';

/**
 * Gets the URL that recipients of a share link open.
 * @param api The Api instance of the server the link belongs to.
 * @param token The share link token.
 * @returns The URL of the share page.
 */
export const getShareLinkUrl = (api: Api, token: string) => (
    `${api.getUri('/web/')}#/${SHARE_ROUTE_PATH}/${encodeURIComponent(token)}`
);
