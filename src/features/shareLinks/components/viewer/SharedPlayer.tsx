import type { Api } from '@jellyfin/sdk';
import Close from '@mui/icons-material/Close';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type Hls from 'hls.js';
import React, { type FC, useCallback, useEffect, useRef, useState } from 'react';

import globalize from 'lib/globalize';

import { getSharedPlaybackInfo, sendSharedPlaybackHeartbeat } from '../../api/shareLinksApi';
import { ShareLinkAccessStatus, type SharedItem, type SharedPlaybackInfo } from '../../types';
import { getAccessStatus, getAccessStatusMessage, getSharedDeviceProfile } from '../../viewer/viewerApi';

/** How often the player tells the server it is still playing. Must be well below the server timeout. */
const HEARTBEAT_INTERVAL_MS = 30 * 1000;
const TICKS_PER_SECOND = 10_000_000;
/** The value of a subtitle selection that turns subtitles off. */
const SUBTITLES_OFF = -1;

interface SharedPlayerProps {
    api: Api
    /** The item to play. Playback must already have been started for it on the server. */
    item: SharedItem
    posterUrl?: string
    /** Called when the user closes the player. The caller is responsible for stopping playback on the server. */
    onClose: () => void
}

interface TrackSelection {
    audioStreamIndex?: number
    subtitleStreamIndex?: number
}

interface StreamRequest {
    /** The media source the track indexes belong to. Required to change tracks of items with several versions. */
    mediaSourceId?: string
    audioStreamIndex?: number
    /** The subtitle to burn into the video, or SUBTITLES_OFF for none. */
    burnInSubtitleIndex?: number
    /** The subtitle to show as selected. Defaults to the subtitle burnt in by the server. */
    selectedSubtitleIndex?: number
}

const canPlayNativeHls = (element: HTMLMediaElement) => (
    !!element.canPlayType('application/vnd.apple.mpegurl').replace(/no/, '')
);

/** Plays a shared item using HLS. */
const SharedPlayer: FC<SharedPlayerProps> = ({ api, item, posterUrl, onClose }) => {
    const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null);
    const hlsRef = useRef<Hls>();
    /** Identifies the latest stream request, so that responses to older requests are ignored. */
    const requestIdRef = useRef(0);
    const [ playbackInfo, setPlaybackInfo ] = useState<SharedPlaybackInfo>();
    const [ selection, setSelection ] = useState<TrackSelection>({});
    const [ errorMessage, setErrorMessage ] = useState<string>();
    const [ isLoading, setIsLoading ] = useState(true);
    const isVideo = item.MediaType === 'Video';

    /** Makes responses to stream requests that are still in progress be ignored. */
    const cancelStreamRequests = useCallback(() => {
        requestIdRef.current++;
    }, []);

    const destroyHls = useCallback(() => {
        hlsRef.current?.destroy();
        hlsRef.current = undefined;
    }, []);

    /** Loads a stream into the media element, starting at the given position. */
    const loadStream = useCallback(async (info: SharedPlaybackInfo, startSeconds: number) => {
        const media = mediaRef.current;
        if (!media) return;

        destroyHls();
        const url = api.getUri(info.StreamUrl);

        const { default: HlsPlayer } = await import('hls.js/dist/hls.js');
        if (HlsPlayer.isSupported()) {
            const hls = new HlsPlayer({ startPosition: startSeconds });
            hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
                if (!data.fatal) return;
                console.error('[SharedPlayer] fatal playback error', data);
                setErrorMessage(globalize.translate('ShareLinkPlaybackError'));
                destroyHls();
            });
            hls.loadSource(url);
            hls.attachMedia(media);
            hlsRef.current = hls;
        } else if (canPlayNativeHls(media)) {
            media.src = url;
            if (startSeconds > 0) {
                media.addEventListener('loadedmetadata', () => {
                    media.currentTime = startSeconds;
                }, { once: true });
            }
        } else {
            setErrorMessage(globalize.translate('ShareLinkUnsupportedBrowser'));
            return;
        }

        media.play().catch(err => {
            // Autoplay can be blocked by the browser, the user can still press play
            console.debug('[SharedPlayer] could not start playback automatically', err);
        });
    }, [ api, destroyHls ]);

    /** Requests a stream from the server for the given track selection. */
    const requestStream = useCallback(async (stream: StreamRequest, startSeconds: number) => {
        const requestId = ++requestIdRef.current;
        const deviceProfile = await getSharedDeviceProfile();
        if (requestId !== requestIdRef.current) return;
        if (!deviceProfile) {
            setErrorMessage(globalize.translate('ShareLinkUnsupportedBrowser'));
            setIsLoading(false);
            return;
        }

        const info = await getSharedPlaybackInfo(api, item.Id, {
            DeviceProfile: deviceProfile,
            MediaSourceId: stream.mediaSourceId,
            StartTimeTicks: Math.floor(startSeconds * TICKS_PER_SECOND),
            AudioStreamIndex: stream.audioStreamIndex,
            SubtitleStreamIndex: stream.burnInSubtitleIndex
        });
        if (requestId !== requestIdRef.current) return;

        setPlaybackInfo(info);
        setSelection({
            audioStreamIndex: info.AudioStreamIndex ?? stream.audioStreamIndex,
            subtitleStreamIndex: stream.selectedSubtitleIndex ?? info.SubtitleStreamIndex ?? SUBTITLES_OFF
        });
        await loadStream(info, startSeconds);
        setIsLoading(false);
    }, [ api, item.Id, loadStream ]);

    // Load the stream when the player opens.
    // Starting and stopping playback on the server is left to the caller, as effects can run more than once.
    useEffect(() => {
        requestStream({}, 0)
            .catch(err => {
                console.error('[SharedPlayer] could not load the stream', err);
                setErrorMessage(globalize.translate(getAccessStatusMessage(getAccessStatus(err))));
                setIsLoading(false);
            });

        return () => {
            cancelStreamRequests();
            destroyHls();
        };
    }, [ cancelStreamRequests, destroyHls, requestStream ]);

    // Keep the viewer slot while playing
    useEffect(() => {
        if (!playbackInfo) return;

        const interval = setInterval(() => {
            sendSharedPlaybackHeartbeat(api).catch(err => {
                console.warn('[SharedPlayer] heartbeat failed', err);
                const status = getAccessStatus(err);
                // A conflict means the server no longer counts this viewer as playing
                const message = status === ShareLinkAccessStatus.Unavailable ?
                    'ShareLinkPlaybackStopped' :
                    getAccessStatusMessage(status);
                mediaRef.current?.pause();
                destroyHls();
                setErrorMessage(globalize.translate(message));
                clearInterval(interval);
            });
        }, HEARTBEAT_INTERVAL_MS);

        return () => clearInterval(interval);
    }, [ api, destroyHls, playbackInfo ]);

    // Free the viewer slot when the page is closed
    useEffect(() => {
        const onPageHide = () => {
            void fetch(api.getUri('/ShareLinks/Viewer/Stop'), {
                method: 'POST',
                headers: { Authorization: api.authorizationHeader },
                keepalive: true
            }).catch(() => { /* The page is closing */ });
        };

        window.addEventListener('pagehide', onPageHide);
        return () => window.removeEventListener('pagehide', onPageHide);
    }, [ api ]);

    // Show the selected external subtitle track
    useEffect(() => {
        const tracks = mediaRef.current?.textTracks;
        if (!tracks) return;

        for (const track of Array.from(tracks)) {
            track.mode = track.id === `sub-${selection.subtitleStreamIndex}` ? 'showing' : 'disabled';
        }
    }, [ selection.subtitleStreamIndex, playbackInfo ]);

    const getCurrentSeconds = () => mediaRef.current?.currentTime ?? 0;

    const onAudioChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        if (!playbackInfo) return;

        const audioStreamIndex = parseInt(e.target.value, 10);
        setSelection(current => ({ ...current, audioStreamIndex }));
        requestStream({
            mediaSourceId: playbackInfo.MediaSourceId,
            audioStreamIndex,
            // Keep the current subtitles
            burnInSubtitleIndex: playbackInfo.SubtitleStreamIndex ?? SUBTITLES_OFF,
            selectedSubtitleIndex: selection.subtitleStreamIndex
        }, getCurrentSeconds())
            .catch(err => {
                console.error('[SharedPlayer] could not change the audio track', err);
                setErrorMessage(globalize.translate('ShareLinkPlaybackError'));
            });
    }, [ playbackInfo, requestStream, selection.subtitleStreamIndex ]);

    const onSubtitleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        if (!playbackInfo) return;

        const subtitleStreamIndex = parseInt(e.target.value, 10);
        const stream = playbackInfo.SubtitleStreams.find(s => s.Index === subtitleStreamIndex);
        const isTextTrack = subtitleStreamIndex === SUBTITLES_OFF || !!stream?.DeliveryUrl;
        const isBurntIn = playbackInfo.SubtitleStreamIndex != null;

        // Text tracks are shown by the browser, unless the current stream has subtitles burnt in that need removing
        if (isTextTrack && !isBurntIn) {
            setSelection(current => ({ ...current, subtitleStreamIndex }));
            return;
        }

        // Other subtitles have to be burnt into the video by the server
        setSelection(current => ({ ...current, subtitleStreamIndex }));
        requestStream({
            mediaSourceId: playbackInfo.MediaSourceId,
            audioStreamIndex: selection.audioStreamIndex,
            burnInSubtitleIndex: isTextTrack ? SUBTITLES_OFF : subtitleStreamIndex,
            selectedSubtitleIndex: subtitleStreamIndex
        }, getCurrentSeconds())
            .catch(err => {
                console.error('[SharedPlayer] could not change the subtitles', err);
                setErrorMessage(globalize.translate('ShareLinkPlaybackError'));
            });
    }, [ playbackInfo, requestStream, selection.audioStreamIndex ]);

    const MediaElement = isVideo ? 'video' : 'audio';

    return (
        <Stack spacing={2}>
            <Stack direction='row' alignItems='center' spacing={1}>
                <Typography variant='h5' component='h2' sx={{ flexGrow: 1 }} noWrap>
                    {item.Name}
                </Typography>
                <Tooltip title={globalize.translate('ButtonClose')}>
                    <IconButton onClick={onClose}>
                        <Close />
                    </IconButton>
                </Tooltip>
            </Stack>

            {errorMessage && <Alert severity='error'>{errorMessage}</Alert>}

            <Box
                sx={{
                    position: 'relative',
                    backgroundColor: 'black',
                    borderRadius: 1,
                    overflow: 'hidden',
                    display: errorMessage && !playbackInfo ? 'none' : 'block'
                }}
            >
                {!isVideo && posterUrl && (
                    <Box
                        component='img'
                        src={posterUrl}
                        alt=''
                        sx={{ display: 'block', maxHeight: '50vh', margin: '0 auto', maxWidth: '100%' }}
                    />
                )}
                <MediaElement
                    ref={mediaRef}
                    controls
                    playsInline
                    crossOrigin='anonymous'
                    poster={isVideo ? posterUrl : undefined}
                    style={{ display: 'block', width: '100%', maxHeight: '75vh' }}
                >
                    {playbackInfo?.SubtitleStreams
                        .filter(stream => stream.DeliveryUrl)
                        .map(stream => (
                            <track
                                key={stream.Index}
                                id={`sub-${stream.Index}`}
                                kind='subtitles'
                                label={stream.DisplayTitle ?? undefined}
                                srcLang={stream.Language ?? undefined}
                                src={api.getUri(stream.DeliveryUrl!)}
                            />
                        ))}
                </MediaElement>
                {isLoading && (
                    <Box
                        sx={{
                            position: 'absolute',
                            inset: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                    >
                        <CircularProgress />
                    </Box>
                )}
            </Box>

            {playbackInfo && (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    {playbackInfo.AudioStreams.length > 1 && (
                        <TextField
                            select
                            size='small'
                            label={globalize.translate('Audio')}
                            value={selection.audioStreamIndex ?? ''}
                            onChange={onAudioChange}
                            sx={{ minWidth: 200 }}
                        >
                            {playbackInfo.AudioStreams.map(stream => (
                                <MenuItem key={stream.Index} value={stream.Index}>
                                    {stream.DisplayTitle ?? stream.Language ?? stream.Index}
                                </MenuItem>
                            ))}
                        </TextField>
                    )}
                    {isVideo && playbackInfo.SubtitleStreams.length > 0 && (
                        <TextField
                            select
                            size='small'
                            label={globalize.translate('Subtitles')}
                            value={selection.subtitleStreamIndex ?? SUBTITLES_OFF}
                            onChange={onSubtitleChange}
                            sx={{ minWidth: 200 }}
                        >
                            <MenuItem value={SUBTITLES_OFF}>{globalize.translate('Off')}</MenuItem>
                            {playbackInfo.SubtitleStreams.map(stream => (
                                <MenuItem key={stream.Index} value={stream.Index}>
                                    {stream.DisplayTitle ?? stream.Language ?? stream.Index}
                                </MenuItem>
                            ))}
                        </TextField>
                    )}
                </Stack>
            )}
        </Stack>
    );
};

export default SharedPlayer;
