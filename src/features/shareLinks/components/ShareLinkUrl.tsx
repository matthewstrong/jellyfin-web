import ContentCopy from '@mui/icons-material/ContentCopy';
import Share from '@mui/icons-material/Share';
import Alert from '@mui/material/Alert';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import React, { type FC, useCallback } from 'react';

import toast from 'components/toast/toast';
import globalize from 'lib/globalize';
import { copy } from 'scripts/clipboard';

interface ShareLinkUrlProps {
    url: string
    title?: string | null
}

const canUseNativeShare = () => typeof navigator.share === 'function';

/** Shows a newly created share link, which cannot be shown again later. */
const ShareLinkUrl: FC<ShareLinkUrlProps> = ({ url, title }) => {
    const onCopy = useCallback(() => {
        copy(url)
            .then(() => toast(globalize.translate('CopyStreamURLSuccess')))
            .catch(() => toast(globalize.translate('CopyFailed')));
    }, [ url ]);

    const onShare = useCallback(() => {
        navigator.share({ title: title ?? undefined, url })
            .catch((err: unknown) => {
                // The user closing the share sheet is not an error
                if (err instanceof Error && err.name === 'AbortError') return;
                console.error('[ShareLinkUrl] failed to share link', err);
            });
    }, [ title, url ]);

    const onFocus = useCallback((e: React.FocusEvent<HTMLInputElement>) => {
        e.target.select();
    }, []);

    return (
        <Stack spacing={2}>
            <TextField
                label={globalize.translate('LabelShareLink')}
                value={url}
                fullWidth
                onFocus={onFocus}
                slotProps={{
                    input: {
                        readOnly: true,
                        endAdornment: (
                            <InputAdornment position='end'>
                                <Tooltip title={globalize.translate('Copy')}>
                                    <IconButton edge={canUseNativeShare() ? false : 'end'} onClick={onCopy}>
                                        <ContentCopy />
                                    </IconButton>
                                </Tooltip>
                                {canUseNativeShare() && (
                                    <Tooltip title={globalize.translate('Share')}>
                                        <IconButton edge='end' onClick={onShare}>
                                            <Share />
                                        </IconButton>
                                    </Tooltip>
                                )}
                            </InputAdornment>
                        )
                    }
                }}
            />
            <Alert severity='info'>
                {globalize.translate('ShareLinkShownOnce')}
            </Alert>
        </Stack>
    );
};

export default ShareLinkUrl;
