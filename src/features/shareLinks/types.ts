import type { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import type { DeviceProfile } from '@jellyfin/sdk/lib/generated-client/models/device-profile';
import type { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';

// NOTE: These types mirror the share link DTOs of the server.
// They can be replaced with the generated SDK models once the SDK includes the share link API.

/** The share link settings of the server, as they apply to the current user. */
export interface ShareLinkServerSettings {
    /** Whether share links are enabled on the server. */
    Enabled: boolean
    /** Whether the current user may create share links. */
    CanCreate: boolean
    /** Whether the current user may allow recipients to download. */
    CanAllowDownload: boolean
    /** The maximum lifetime of a share link in days, or 0 for no limit. */
    MaxLifetimeDays: number
    /** Whether share links must be protected with a password. */
    RequirePassword: boolean
}

/** The editable settings of a share link. */
export interface ShareLinkSettings {
    Name?: string | null
    DateExpires?: string | null
    Password?: string | null
    MaxPlays?: number | null
    MaxConcurrentViewers?: number | null
    AllowDownload: boolean
    RemovePassword?: boolean
}

/** A share link, as seen by its owner or an administrator. */
export interface ShareLink {
    Id: string
    Name?: string | null
    UserId: string
    UserName?: string | null
    ItemId: string
    ItemName?: string | null
    ItemType?: BaseItemKind | null
    DateCreated: string
    DateExpires?: string | null
    DateLastPlayed?: string | null
    HasPassword: boolean
    MaxPlays?: number | null
    PlayCount: number
    MaxConcurrentViewers?: number | null
    ActiveViewers: number
    AllowDownload: boolean
    IsExpired: boolean
}

/** A share link together with its secret token. The token is only returned when it is created. */
export interface ShareLinkWithToken {
    ShareLink: ShareLink
    Token: string
}

/** The reasons the server gives for refusing access to a share link. */
export enum ShareLinkAccessStatus {
    Success = 'Success',
    NotFound = 'NotFound',
    Expired = 'Expired',
    PlayLimitReached = 'PlayLimitReached',
    PasswordRequired = 'PasswordRequired',
    InvalidPassword = 'InvalidPassword',
    TooManyAttempts = 'TooManyAttempts',
    ViewerLimitReached = 'ViewerLimitReached',
    Unavailable = 'Unavailable',
    Forbidden = 'Forbidden'
}

export interface ShareLinkError {
    Status: ShareLinkAccessStatus
}

/** The public details of a shared item. */
export interface SharedItem {
    Id: string
    Name?: string | null
    Type: BaseItemKind
    MediaType: MediaType
    Overview?: string | null
    ProductionYear?: number | null
    RunTimeTicks?: number | null
    OfficialRating?: string | null
    Genres: string[]
    IndexNumber?: number | null
    ParentIndexNumber?: number | null
    SeriesName?: string | null
    SeasonName?: string | null
    Album?: string | null
    Artists: string[]
    PrimaryImageItemId?: string | null
    PrimaryImageTag?: string | null
    BackdropImageItemId?: string | null
    BackdropImageTag?: string | null
    CanDownload: boolean
}

/** What a share link gives access to. */
export interface SharedContent {
    Name?: string | null
    SharedBy?: string | null
    DateExpires?: string | null
    PlaysRemaining?: number | null
    AllowDownload: boolean
    Item: SharedItem
    Items: SharedItem[]
}

export interface ShareLinkViewerSession {
    ViewerToken: string
    Content: SharedContent
}

export interface SharedPlaybackRequest {
    DeviceProfile: DeviceProfile
    MaxStreamingBitrate?: number
    StartTimeTicks?: number
    MediaSourceId?: string
    AudioStreamIndex?: number
    SubtitleStreamIndex?: number
}

export interface SharedMediaStream {
    Index: number
    DisplayTitle?: string | null
    Language?: string | null
    IsDefault: boolean
    IsForced: boolean
    /** The URL of an external (WebVTT) subtitle. Subtitles without one are burnt into the video. */
    DeliveryUrl?: string | null
}

export interface SharedPlaybackInfo {
    PlaySessionId: string
    MediaSourceId: string
    StreamUrl: string
    RunTimeTicks?: number | null
    AudioStreamIndex?: number | null
    SubtitleStreamIndex?: number | null
    AudioStreams: SharedMediaStream[]
    SubtitleStreams: SharedMediaStream[]
}
