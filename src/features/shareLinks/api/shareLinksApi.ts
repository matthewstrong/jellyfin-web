import type { Api } from '@jellyfin/sdk';
import type { AxiosRequestConfig, Method } from 'axios';

import type {
    ShareLink,
    ShareLinkServerSettings,
    ShareLinkSettings,
    ShareLinkViewerSession,
    ShareLinkWithToken,
    SharedContent,
    SharedPlaybackInfo,
    SharedPlaybackRequest
} from '../types';

// NOTE: The share link API is not part of the SDK yet, so requests are sent with the axios instance of the SDK.
// Replace these with the generated SDK functions once they are available.

const request = async <T = void>(
    api: Api,
    method: Method,
    url: string,
    data?: unknown,
    options?: AxiosRequestConfig
): Promise<T> => {
    const response = await api.axiosInstance.request<T>({
        ...options,
        method,
        url: api.getUri(url),
        data,
        headers: {
            ...options?.headers,
            Authorization: api.authorizationHeader
        }
    });

    return response.data;
};

export const getShareLinkServerSettings = (api: Api, options?: AxiosRequestConfig) => (
    request<ShareLinkServerSettings>(api, 'GET', '/ShareLinks/Settings', undefined, options)
);

export const getShareLinks = (api: Api, userId?: string, options?: AxiosRequestConfig) => (
    request<ShareLink[]>(api, 'GET', '/ShareLinks', undefined, {
        ...options,
        params: { userId }
    })
);

export const createShareLink = (api: Api, itemId: string, settings: ShareLinkSettings) => (
    request<ShareLinkWithToken>(api, 'POST', `/Items/${itemId}/ShareLinks`, settings)
);

export const updateShareLink = (api: Api, shareLinkId: string, settings: ShareLinkSettings) => (
    request<ShareLink>(api, 'POST', `/ShareLinks/${shareLinkId}`, settings)
);

export const regenerateShareLinkToken = (api: Api, shareLinkId: string) => (
    request<ShareLinkWithToken>(api, 'POST', `/ShareLinks/${shareLinkId}/Token`)
);

export const deleteShareLink = (api: Api, shareLinkId: string) => (
    request(api, 'DELETE', `/ShareLinks/${shareLinkId}`)
);

// Recipient (viewer) endpoints. These use an Api instance authenticated with the viewer token.

export const redeemShareLink = (api: Api, token: string, password?: string) => (
    request<ShareLinkViewerSession>(api, 'POST', '/ShareLinks/Redeem', {
        Token: token,
        Password: password || undefined
    })
);

export const getSharedContent = (api: Api, options?: AxiosRequestConfig) => (
    request<SharedContent>(api, 'GET', '/ShareLinks/Viewer', undefined, options)
);

export const startSharedPlayback = (api: Api, itemId: string, download = false) => (
    request(api, 'POST', `/ShareLinks/Viewer/Items/${itemId}/Play`, { Download: download })
);

export const getSharedPlaybackInfo = (api: Api, itemId: string, playbackRequest: SharedPlaybackRequest) => (
    request<SharedPlaybackInfo>(api, 'POST', `/ShareLinks/Viewer/Items/${itemId}/PlaybackInfo`, playbackRequest)
);

export const sendSharedPlaybackHeartbeat = (api: Api) => (
    request(api, 'POST', '/ShareLinks/Viewer/Heartbeat')
);

export const stopSharedPlayback = (api: Api) => (
    request(api, 'POST', '/ShareLinks/Viewer/Stop')
);
