import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { LocationType } from '@jellyfin/sdk/lib/generated-client/models/location-type';
import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import { describe, expect, it, vi } from 'vitest';

import { isShareableItem } from './canCreateShareLink';

vi.mock('lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));

const item = (overrides: BaseItemDto): BaseItemDto => ({
    Type: BaseItemKind.Movie,
    MediaType: MediaType.Video,
    IsFolder: false,
    LocationType: LocationType.FileSystem,
    ...overrides
});

describe('isShareableItem', () => {
    it.each([
        BaseItemKind.Movie,
        BaseItemKind.Episode,
        BaseItemKind.MusicVideo,
        BaseItemKind.Video
    ])('allows playable %s items', type => {
        expect(isShareableItem(item({ Type: type }))).toBe(true);
    });

    it('allows songs', () => {
        expect(isShareableItem(item({ Type: BaseItemKind.Audio, MediaType: MediaType.Audio }))).toBe(true);
    });

    it.each([
        BaseItemKind.Series,
        BaseItemKind.Season,
        BaseItemKind.MusicAlbum
    ])('allows %s folders', type => {
        expect(isShareableItem(item({ Type: type, IsFolder: true, MediaType: MediaType.Unknown }))).toBe(true);
    });

    it('rejects other folders, photos, books, live TV and missing items', () => {
        expect(isShareableItem(item({ Type: BaseItemKind.BoxSet, IsFolder: true }))).toBe(false);
        expect(isShareableItem(item({ Type: BaseItemKind.Photo, MediaType: MediaType.Photo }))).toBe(false);
        expect(isShareableItem(item({ Type: BaseItemKind.Book, MediaType: MediaType.Book }))).toBe(false);
        expect(isShareableItem(item({ Type: BaseItemKind.TvChannel }))).toBe(false);
        expect(isShareableItem(item({ LocationType: LocationType.Virtual }))).toBe(false);
    });
});
