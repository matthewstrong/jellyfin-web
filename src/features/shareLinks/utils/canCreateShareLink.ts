import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { LocationType } from '@jellyfin/sdk/lib/generated-client/models/location-type';
import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';

import { ServerConnections } from 'lib/jellyfin-apiclient';
import { queryClient } from 'utils/query/queryClient';

import { getShareLinkServerSettings } from '../api/shareLinksApi';
import { SETTINGS_QUERY_KEY } from '../api/useShareLinkServerSettings';

/** Folder types that can be shared as a whole. Keep in sync with the server. */
const SHAREABLE_FOLDER_TYPES: BaseItemKind[] = [
    BaseItemKind.MusicAlbum,
    BaseItemKind.Season,
    BaseItemKind.Series
];

const UNSHAREABLE_TYPES: BaseItemKind[] = [
    BaseItemKind.LiveTvChannel,
    BaseItemKind.LiveTvProgram,
    BaseItemKind.Program,
    BaseItemKind.TvChannel
];

/** Gets whether the server allows sharing an item with a share link. */
export const isShareableItem = (item: BaseItemDto) => {
    if (!item.Type || item.LocationType === LocationType.Virtual) return false;
    if (SHAREABLE_FOLDER_TYPES.includes(item.Type)) return true;

    return !item.IsFolder
        && !UNSHAREABLE_TYPES.includes(item.Type)
        && (item.MediaType === MediaType.Video || item.MediaType === MediaType.Audio);
};

/**
 * Gets whether a user can create a share link for an item.
 * @param item The item to share.
 * @param user The current user.
 */
export const canCreateShareLink = async (item: BaseItemDto, user: UserDto) => {
    if (!user.Policy?.EnablePublicSharing || !isShareableItem(item)) return false;

    const api = ServerConnections.getApi(item.ServerId ?? undefined);
    if (!api) return false;

    try {
        const settings = await queryClient.query({
            queryKey: [ SETTINGS_QUERY_KEY, user.Id ],
            queryFn: ({ signal }) => getShareLinkServerSettings(api, { signal })
        });

        return settings.CanCreate;
    } catch (err) {
        // Servers without share link support do not have this endpoint
        console.debug('[canCreateShareLink] could not get share link settings', err);
        return false;
    }
};
