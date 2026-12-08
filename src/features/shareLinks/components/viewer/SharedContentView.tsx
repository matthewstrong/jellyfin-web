import type { Api } from '@jellyfin/sdk';
import Download from '@mui/icons-material/Download';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import formatDistanceToNow from 'date-fns/formatDistanceToNow';
import parseISO from 'date-fns/parseISO';
import React, { type FC } from 'react';

import { useLocale } from 'hooks/useLocale';
import globalize from 'lib/globalize';
import { getDisplayRunningTime } from 'scripts/datetime';

import type { SharedContent, SharedItem } from '../../types';

interface SharedContentViewProps {
    api: Api
    content: SharedContent
    onPlay: (item: SharedItem) => void
    onDownload: (item: SharedItem) => void
}

export const getPrimaryImageUrl = (api: Api, item: SharedItem, maxWidth: number) => (
    item.PrimaryImageItemId && item.PrimaryImageTag ?
        api.getUri(`/Items/${item.PrimaryImageItemId}/Images/Primary`, {
            tag: item.PrimaryImageTag,
            maxWidth,
            quality: 90
        }) :
        undefined
);

const getItemTitle = (item: SharedItem) => {
    if (item.Type === 'Episode' && item.IndexNumber != null) {
        const prefix = item.ParentIndexNumber != null ?
            `S${item.ParentIndexNumber}:E${item.IndexNumber}` :
            `E${item.IndexNumber}`;
        return `${prefix} - ${item.Name ?? ''}`;
    }

    if (item.Type === 'Audio' && item.IndexNumber != null) {
        return `${item.IndexNumber}. ${item.Name ?? ''}`;
    }

    return item.Name ?? '';
};

const getSubtitle = (item: SharedItem) => [
    item.SeriesName,
    item.Album,
    item.Artists.join(', ') || undefined,
    item.ProductionYear?.toString(),
    item.RunTimeTicks ? getDisplayRunningTime(item.RunTimeTicks) : undefined,
    item.OfficialRating
].filter(Boolean).join(' · ');

/** Shows what a share link gives access to. */
const SharedContentView: FC<SharedContentViewProps> = ({ api, content, onPlay, onDownload }) => {
    const { dateFnsLocale } = useLocale();
    const root = content.Item;
    const isSingleItem = content.Items.length === 1 && content.Items[0].Id === root.Id;
    const posterUrl = getPrimaryImageUrl(api, root, 600);
    const isPlayLimitReached = content.PlaysRemaining === 0;

    return (
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={4}>
            {posterUrl && (
                <Box
                    component='img'
                    src={posterUrl}
                    alt=''
                    sx={{
                        width: { xs: '60%', md: 280 },
                        alignSelf: { xs: 'center', md: 'flex-start' },
                        borderRadius: 1,
                        boxShadow: 6,
                        flexShrink: 0
                    }}
                />
            )}

            <Stack spacing={2} sx={{ flexGrow: 1, minWidth: 0 }}>
                {content.SharedBy && (
                    <Typography variant='overline' color='text.secondary'>
                        {globalize.translate('ShareLinkSharedBy', content.SharedBy)}
                    </Typography>
                )}
                <Typography variant='h3' component='h1'>
                    {content.Name || root.Name}
                </Typography>
                {getSubtitle(root) && (
                    <Typography color='text.secondary'>{getSubtitle(root)}</Typography>
                )}

                <Stack direction='row' spacing={1} flexWrap='wrap' useFlexGap>
                    {content.DateExpires && (
                        <Chip
                            size='small'
                            label={globalize.translate(
                                'ShareLinkExpiresIn',
                                formatDistanceToNow(parseISO(content.DateExpires), { locale: dateFnsLocale })
                            )}
                        />
                    )}
                    {content.PlaysRemaining != null && (
                        <Chip
                            size='small'
                            color={isPlayLimitReached ? 'error' : 'default'}
                            label={globalize.translate('ShareLinkPlaysRemaining', content.PlaysRemaining)}
                        />
                    )}
                    {root.Genres.slice(0, 3).map(genre => (
                        <Chip key={genre} size='small' variant='outlined' label={genre} />
                    ))}
                </Stack>

                {isSingleItem && (
                    <Stack direction='row' spacing={2}>
                        <Button
                            variant='contained'
                            size='large'
                            startIcon={<PlayArrow />}
                            disabled={isPlayLimitReached}
                            onClick={() => onPlay(root)}
                        >
                            {globalize.translate('Play')}
                        </Button>
                        {content.Items[0].CanDownload && (
                            <Button
                                variant='outlined'
                                size='large'
                                startIcon={<Download />}
                                disabled={isPlayLimitReached}
                                onClick={() => onDownload(root)}
                            >
                                {globalize.translate('Download')}
                            </Button>
                        )}
                    </Stack>
                )}

                {root.Overview && (
                    <Typography sx={{ whiteSpace: 'pre-line' }}>{root.Overview}</Typography>
                )}

                {!isSingleItem && (
                    content.Items.length ? (
                        <List>
                            {content.Items.map(item => (
                                <ListItem
                                    key={item.Id}
                                    disablePadding
                                    secondaryAction={item.CanDownload && (
                                        <Tooltip title={globalize.translate('Download')}>
                                            <span>
                                                <IconButton
                                                    edge='end'
                                                    disabled={isPlayLimitReached}
                                                    onClick={() => onDownload(item)}
                                                >
                                                    <Download />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                    )}
                                >
                                    <ListItemButton disabled={isPlayLimitReached} onClick={() => onPlay(item)}>
                                        <PlayArrow sx={{ marginRight: 2 }} />
                                        <ListItemText
                                            primary={getItemTitle(item)}
                                            secondary={item.RunTimeTicks ? getDisplayRunningTime(item.RunTimeTicks) : undefined}
                                        />
                                    </ListItemButton>
                                </ListItem>
                            ))}
                        </List>
                    ) : (
                        <Typography color='text.secondary'>
                            {globalize.translate('MessageNoItemsAvailable')}
                        </Typography>
                    )
                )}
            </Stack>
        </Stack>
    );
};

export default SharedContentView;
