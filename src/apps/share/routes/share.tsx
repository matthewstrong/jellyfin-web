import type { Api } from '@jellyfin/sdk';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';

import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import {
    getSharedContent,
    redeemShareLink,
    startSharedPlayback,
    stopSharedPlayback
} from 'features/shareLinks/api/shareLinksApi';
import SharedContentView, { getPrimaryImageUrl } from 'features/shareLinks/components/viewer/SharedContentView';
import SharedPlayer from 'features/shareLinks/components/viewer/SharedPlayer';
import { ShareLinkAccessStatus, type SharedContent, type SharedItem } from 'features/shareLinks/types';
import {
    createViewerApi,
    getAccessStatus,
    getAccessStatusMessage,
    viewerTokenStorage
} from 'features/shareLinks/viewer/viewerApi';
import globalize from 'lib/globalize';

interface ViewerSession {
    api: Api
    viewerToken: string
    content: SharedContent
}

const PASSWORD_STATUSES = [
    ShareLinkAccessStatus.PasswordRequired,
    ShareLinkAccessStatus.InvalidPassword
];

/** The page that recipients of a share link open. It does not require a Jellyfin account. */
export const Component = () => {
    const { token = '' } = useParams();
    const [ session, setSession ] = useState<ViewerSession>();
    const [ status, setStatus ] = useState<ShareLinkAccessStatus>();
    const [ password, setPassword ] = useState('');
    const [ isRedeeming, setIsRedeeming ] = useState(false);
    const [ playingItem, setPlayingItem ] = useState<SharedItem>();
    const [ actionError, setActionError ] = useState<string>();

    const anonymousApi = useMemo(() => createViewerApi(), []);

    const redeem = useCallback(async (linkPassword?: string) => {
        if (!anonymousApi) {
            setStatus(ShareLinkAccessStatus.Unavailable);
            return;
        }

        setIsRedeeming(true);
        try {
            const result = await redeemShareLink(anonymousApi, token, linkPassword);
            const api = createViewerApi(result.ViewerToken);
            if (!api) throw new Error('No Api instance available');

            viewerTokenStorage.set(token, result.ViewerToken);
            setSession({ api, viewerToken: result.ViewerToken, content: result.Content });
            setStatus(ShareLinkAccessStatus.Success);
        } catch (err) {
            console.info('[SharePage] could not open share link', err);
            setStatus(getAccessStatus(err));
        } finally {
            setIsRedeeming(false);
        }
    }, [ anonymousApi, token ]);

    // Open the link, reusing the viewer token of this tab if it is still valid
    useEffect(() => {
        const viewerToken = viewerTokenStorage.get(token);
        const api = viewerToken ? createViewerApi(viewerToken) : undefined;
        if (!viewerToken || !api) {
            void redeem();
            return;
        }

        getSharedContent(api)
            .then(content => {
                setSession({ api, viewerToken, content });
                setStatus(ShareLinkAccessStatus.Success);
            })
            .catch(() => {
                viewerTokenStorage.remove(token);
                void redeem();
            });
    }, [ redeem, token ]);

    const refreshContent = useCallback(() => {
        if (!session) return;
        getSharedContent(session.api)
            .then(content => setSession(current => current && { ...current, content }))
            .catch(err => {
                console.warn('[SharePage] could not refresh the shared content', err);
            });
    }, [ session ]);

    const onPasswordSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        void redeem(password);
    }, [ password, redeem ]);

    const onPlay = useCallback((item: SharedItem) => {
        if (!session) return;
        setActionError(undefined);

        // Playback is started here rather than in the player, so that a play is only counted when the user asks for it
        startSharedPlayback(session.api, item.Id)
            .then(() => {
                setPlayingItem(item);
                window.scrollTo({ top: 0, behavior: 'smooth' });
                refreshContent();
            })
            .catch(err => {
                console.error('[SharePage] could not start playback', err);
                setPlayingItem(undefined);
                setActionError(globalize.translate(getAccessStatusMessage(getAccessStatus(err))));
            });
    }, [ refreshContent, session ]);

    const onClosePlayer = useCallback(() => {
        setPlayingItem(undefined);
        if (!session) return;

        stopSharedPlayback(session.api)
            .catch(err => {
                console.warn('[SharePage] could not stop playback', err);
            })
            .finally(refreshContent);
    }, [ refreshContent, session ]);

    const onDownload = useCallback((item: SharedItem) => {
        if (!session) return;
        setActionError(undefined);

        startSharedPlayback(session.api, item.Id, true)
            .then(() => {
                const link = document.createElement('a');
                link.href = session.api.getUri(`/Items/${item.Id}/Download`, { ApiKey: session.viewerToken });
                link.download = '';
                link.rel = 'noopener';
                document.body.appendChild(link);
                link.click();
                link.remove();
                refreshContent();
            })
            .catch(err => {
                console.error('[SharePage] could not start the download', err);
                setActionError(globalize.translate(getAccessStatusMessage(getAccessStatus(err))));
            });
    }, [ refreshContent, session ]);

    const backdropUrl = useMemo(() => {
        const item = session?.content.Item;
        if (!session || !item?.BackdropImageItemId || !item.BackdropImageTag) return undefined;
        return session.api.getUri(`/Items/${item.BackdropImageItemId}/Images/Backdrop`, {
            tag: item.BackdropImageTag,
            maxWidth: 1920,
            quality: 80
        });
    }, [ session ]);

    let content;
    if (status === undefined || (isRedeeming && !PASSWORD_STATUSES.includes(status))) {
        content = <Loading />;
    } else if (session && status === ShareLinkAccessStatus.Success) {
        content = (
            <Stack spacing={3}>
                {actionError && <Alert severity='error'>{actionError}</Alert>}
                {playingItem && (
                    <SharedPlayer
                        key={playingItem.Id}
                        api={session.api}
                        item={playingItem}
                        posterUrl={getPrimaryImageUrl(session.api, playingItem, 800)}
                        onClose={onClosePlayer}
                    />
                )}
                <SharedContentView
                    api={session.api}
                    content={session.content}
                    onPlay={onPlay}
                    onDownload={onDownload}
                />
            </Stack>
        );
    } else if (PASSWORD_STATUSES.includes(status)) {
        content = (
            <Paper sx={{ padding: 3, maxWidth: 420, margin: '10vh auto 0' }}>
                <form onSubmit={onPasswordSubmit}>
                    <Stack spacing={2}>
                        <Typography variant='h5' component='h1'>
                            {globalize.translate('HeaderShareLinkPasswordRequired')}
                        </Typography>
                        <Typography color='text.secondary'>
                            {globalize.translate('ShareLinkPasswordRequired')}
                        </Typography>
                        {status === ShareLinkAccessStatus.InvalidPassword && (
                            <Alert severity='error'>{globalize.translate('ShareLinkErrorInvalidPassword')}</Alert>
                        )}
                        <TextField
                            type='password'
                            label={globalize.translate('LabelPassword')}
                            value={password}
                            required
                            onChange={e => setPassword(e.target.value)}
                        />
                        <Button type='submit' variant='contained' disabled={isRedeeming || !password}>
                            {globalize.translate('ButtonSubmit')}
                        </Button>
                    </Stack>
                </form>
            </Paper>
        );
    } else {
        content = (
            <Alert severity='warning' sx={{ maxWidth: 600, margin: '10vh auto 0' }}>
                {globalize.translate(getAccessStatusMessage(status))}
            </Alert>
        );
    }

    return (
        <Page
            id='sharePage'
            title={session?.content.Name || session?.content.Item.Name || globalize.translate('Share')}
            className='mainAnimatedPage standalonePage'
            isBackButtonEnabled={false}
            isNowPlayingBarEnabled={false}
        >
            {backdropUrl && (
                <Box
                    aria-hidden
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: -1,
                        backgroundImage: `url("${backdropUrl}")`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        opacity: 0.2,
                        filter: 'blur(4px)'
                    }}
                />
            )}
            <Container maxWidth='lg' sx={{ paddingTop: 4, paddingBottom: 6 }}>
                {content}
            </Container>
        </Page>
    );
};

Component.displayName = 'SharePage';
