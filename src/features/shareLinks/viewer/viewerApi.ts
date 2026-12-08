import type { Api } from '@jellyfin/sdk';
import type { DeviceProfile } from '@jellyfin/sdk/lib/generated-client/models/device-profile';
import { MediaStreamProtocol } from '@jellyfin/sdk/lib/generated-client/models/media-stream-protocol';
import type { AxiosError } from 'axios';

import { appHost } from 'components/apphost';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import { toApi } from 'lib/jellyfin-apiclient/utils/compat';

import { type ShareLinkError, ShareLinkAccessStatus } from '../types';

/**
 * Creates an Api instance for a share link recipient.
 * The instance never uses the token of a signed in user, so that recipients only get the access the link gives.
 * @param viewerToken The viewer token returned when redeeming the link.
 */
export const createViewerApi = (viewerToken?: string): Api | undefined => {
    const apiClient = ServerConnections.currentApiClient();
    if (!apiClient) return undefined;

    const api = toApi(apiClient);
    api.update({ accessToken: viewerToken ?? '' });
    return api;
};

/**
 * Gets the device profile to send for shared playback.
 * Share links only allow HLS streams, so all other transcoding profiles are removed.
 * @returns The device profile, or undefined if this browser cannot play HLS.
 */
export const getSharedDeviceProfile = async (): Promise<DeviceProfile | undefined> => {
    const profile = await appHost.getDeviceProfile() as DeviceProfile;
    const transcodingProfiles = profile.TranscodingProfiles?.filter(p => p.Protocol === MediaStreamProtocol.Hls);
    if (!transcodingProfiles?.length) return undefined;

    return {
        ...profile,
        DirectPlayProfiles: [],
        TranscodingProfiles: transcodingProfiles
    };
};

/** Gets the reason the server refused a share link request. */
export const getAccessStatus = (error: unknown): ShareLinkAccessStatus => {
    const response = (error as AxiosError<ShareLinkError | undefined>)?.response;
    if (response?.data && typeof response.data === 'object' && response.data.Status) {
        return response.data.Status;
    }

    switch (response?.status) {
        case 401:
            return ShareLinkAccessStatus.Unavailable;
        case 404:
            return ShareLinkAccessStatus.NotFound;
        case 410:
            return ShareLinkAccessStatus.Expired;
        case 429:
            return ShareLinkAccessStatus.TooManyAttempts;
        default:
            return ShareLinkAccessStatus.Unavailable;
    }
};

export const ACCESS_STATUS_MESSAGES: Partial<Record<ShareLinkAccessStatus, string>> = {
    [ShareLinkAccessStatus.NotFound]: 'ShareLinkErrorNotFound',
    [ShareLinkAccessStatus.Expired]: 'ShareLinkErrorExpired',
    [ShareLinkAccessStatus.PlayLimitReached]: 'ShareLinkErrorPlayLimitReached',
    // NOTE: This is a translation key, not a password
    // eslint-disable-next-line sonarjs/no-hardcoded-passwords
    [ShareLinkAccessStatus.InvalidPassword]: 'ShareLinkErrorInvalidPassword',
    [ShareLinkAccessStatus.TooManyAttempts]: 'ShareLinkErrorTooManyAttempts',
    [ShareLinkAccessStatus.ViewerLimitReached]: 'ShareLinkErrorViewerLimitReached'
};

/** Gets the translation key of the message for an access status. */
export const getAccessStatusMessage = (status: ShareLinkAccessStatus) => (
    ACCESS_STATUS_MESSAGES[status] ?? 'ShareLinkErrorUnavailable'
);

const VIEWER_TOKEN_STORAGE_PREFIX = 'shareLinkViewer-';

/**
 * Remembers the viewer token of a link for the browser tab, so reloading the page does not ask for the password again.
 * Session storage is cleared when the tab is closed.
 */
export const viewerTokenStorage = {
    get: (token: string) => {
        try {
            return sessionStorage.getItem(VIEWER_TOKEN_STORAGE_PREFIX + token) ?? undefined;
        } catch {
            return undefined;
        }
    },
    set: (token: string, viewerToken: string) => {
        try {
            sessionStorage.setItem(VIEWER_TOKEN_STORAGE_PREFIX + token, viewerToken);
        } catch {
            // Storage may be unavailable, e.g. in private browsing
        }
    },
    remove: (token: string) => {
        try {
            sessionStorage.removeItem(VIEWER_TOKEN_STORAGE_PREFIX + token);
        } catch {
            // Storage may be unavailable, e.g. in private browsing
        }
    }
};
