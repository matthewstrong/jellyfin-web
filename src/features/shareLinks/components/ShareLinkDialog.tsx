import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import type { AxiosError } from 'axios';
import React, { type FC, type FormEvent, useCallback, useMemo, useState } from 'react';

import Loading from 'components/loading/LoadingComponent';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useCreateShareLink, useUpdateShareLink } from '../api/useShareLinkMutations';
import { useShareLinkServerSettings } from '../api/useShareLinkServerSettings';
import type { ShareLink, ShareLinkServerSettings, ShareLinkSettings } from '../types';
import {
    ShareLinkExpiration,
    getDefaultExpiration,
    getExpirationLabel,
    getExpirationOptions,
    toExpirationDate
} from '../utils/expiration';
import { getShareLinkUrl } from '../utils/shareLinkUrl';
import ShareLinkUrl from './ShareLinkUrl';

interface SharedItemInfo {
    Id?: string | null
    Name?: string | null
}

interface ShareLinkDialogProps {
    open: boolean
    /** The item to share. Required when creating a new link. */
    item?: SharedItemInfo
    /** The link to edit. A new link is created when this is not set. */
    shareLink?: ShareLink
    onClose: () => void
    /** Called once the dialog has finished closing. */
    onExited?: () => void
}

interface FormState {
    name: string
    expiration: ShareLinkExpiration
    password: string
    removePassword: boolean
    maxPlays: string
    maxViewers: string
    allowDownload: boolean
}

const getInitialState = (settings: ShareLinkServerSettings, shareLink?: ShareLink): FormState => ({
    name: shareLink?.Name ?? '',
    expiration: shareLink && !shareLink.IsExpired ?
        ShareLinkExpiration.Current :
        getDefaultExpiration(settings.MaxLifetimeDays),
    password: '',
    removePassword: false,
    maxPlays: shareLink?.MaxPlays?.toString() ?? '',
    maxViewers: shareLink?.MaxConcurrentViewers?.toString() ?? '',
    allowDownload: (shareLink?.AllowDownload ?? false) && settings.CanAllowDownload
});

const parseLimit = (value: string) => {
    const limit = parseInt(value, 10);
    return Number.isNaN(limit) || limit < 1 ? null : limit;
};

const getErrorMessage = (error: unknown) => {
    const response = (error as AxiosError<unknown>)?.response;
    if (response?.status === 403) return globalize.translate('ShareLinkErrorNotAllowed');
    if (response?.status === 400 && typeof response.data === 'string' && response.data) return response.data;
    return globalize.translate('ErrorDefault');
};

interface ShareLinkFormProps {
    settings: ShareLinkServerSettings
    item?: SharedItemInfo
    shareLink?: ShareLink
    onClose: () => void
}

const ShareLinkForm: FC<ShareLinkFormProps> = ({ settings, item, shareLink, onClose }) => {
    const { api } = useApi();
    const createShareLink = useCreateShareLink();
    const updateShareLink = useUpdateShareLink();
    const [ state, setState ] = useState<FormState>(() => getInitialState(settings, shareLink));
    const [ createdUrl, setCreatedUrl ] = useState<string>();

    const isEditing = !!shareLink;
    const mutation = isEditing ? updateShareLink : createShareLink;
    const hasPassword = !!shareLink?.HasPassword && !state.removePassword;
    const isPasswordMissing = settings.RequirePassword && !hasPassword && !state.password;

    const expirationOptions = useMemo(() => (
        getExpirationOptions(settings.MaxLifetimeDays, isEditing && !shareLink.IsExpired)
    ), [ isEditing, settings.MaxLifetimeDays, shareLink ]);

    const setField = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
        setState(current => ({ ...current, [key]: value }));
    }, []);

    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        if (!api || isPasswordMissing) return;

        const shareLinkSettings: ShareLinkSettings = {
            Name: state.name.trim() || null,
            DateExpires: state.expiration === ShareLinkExpiration.Current ?
                shareLink?.DateExpires :
                toExpirationDate(state.expiration),
            Password: state.password || null,
            RemovePassword: state.removePassword,
            MaxPlays: parseLimit(state.maxPlays),
            MaxConcurrentViewers: parseLimit(state.maxViewers),
            AllowDownload: state.allowDownload
        };

        if (shareLink) {
            updateShareLink.mutate({ shareLinkId: shareLink.Id, settings: shareLinkSettings }, {
                onSuccess: onClose
            });
        } else if (item?.Id) {
            createShareLink.mutate({ itemId: item.Id, settings: shareLinkSettings }, {
                onSuccess: result => setCreatedUrl(getShareLinkUrl(api, result.Token))
            });
        }
    }, [ api, createShareLink, isPasswordMissing, item, onClose, shareLink, state, updateShareLink ]);

    if (createdUrl) {
        return (
            <>
                <DialogContent>
                    <ShareLinkUrl url={createdUrl} title={state.name.trim() || item?.Name} />
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>
                        {globalize.translate('ButtonDone')}
                    </Button>
                </DialogActions>
            </>
        );
    }

    return (
        <form onSubmit={onSubmit}>
            <DialogContent>
                <Stack spacing={3}>
                    {mutation.isError && (
                        <Alert severity='error'>{getErrorMessage(mutation.error)}</Alert>
                    )}

                    <TextField
                        label={globalize.translate('LabelName')}
                        value={state.name}
                        placeholder={item?.Name ?? shareLink?.ItemName ?? undefined}
                        helperText={globalize.translate('ShareLinkNameHelp')}
                        slotProps={{ htmlInput: { maxLength: 128 } }}
                        onChange={e => setField('name', e.target.value)}
                    />

                    <TextField
                        select
                        label={globalize.translate('LabelShareLinkExpires')}
                        value={state.expiration}
                        onChange={e => setField('expiration', e.target.value as ShareLinkExpiration)}
                    >
                        {expirationOptions.map(option => (
                            <MenuItem key={option} value={option}>
                                {globalize.translate(...getExpirationLabel(option))}
                            </MenuItem>
                        ))}
                    </TextField>

                    <Stack spacing={1}>
                        <TextField
                            type='password'
                            autoComplete='new-password'
                            label={globalize.translate('LabelPassword')}
                            value={state.password}
                            required={settings.RequirePassword && !hasPassword}
                            helperText={globalize.translate(
                                shareLink?.HasPassword ? 'ShareLinkPasswordChangeHelp' : 'ShareLinkPasswordHelp'
                            )}
                            slotProps={{ htmlInput: { maxLength: 256 } }}
                            onChange={e => setField('password', e.target.value)}
                        />
                        {shareLink?.HasPassword && !settings.RequirePassword && (
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={state.removePassword}
                                        onChange={e => setField('removePassword', e.target.checked)}
                                    />
                                }
                                label={globalize.translate('ShareLinkRemovePassword')}
                            />
                        )}
                    </Stack>

                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                        <TextField
                            type='number'
                            label={globalize.translate('LabelShareLinkMaxPlays')}
                            value={state.maxPlays}
                            placeholder={globalize.translate('Unlimited')}
                            helperText={globalize.translate('ShareLinkMaxPlaysHelp')}
                            slotProps={{ htmlInput: { min: 1, step: 1 } }}
                            fullWidth
                            onChange={e => setField('maxPlays', e.target.value)}
                        />
                        <TextField
                            type='number'
                            label={globalize.translate('LabelShareLinkMaxViewers')}
                            value={state.maxViewers}
                            placeholder={globalize.translate('Unlimited')}
                            helperText={globalize.translate('ShareLinkMaxViewersHelp')}
                            slotProps={{ htmlInput: { min: 1, step: 1 } }}
                            fullWidth
                            onChange={e => setField('maxViewers', e.target.value)}
                        />
                    </Stack>

                    <div>
                        <FormControlLabel
                            control={
                                <Switch
                                    checked={state.allowDownload}
                                    disabled={!settings.CanAllowDownload}
                                    onChange={e => setField('allowDownload', e.target.checked)}
                                />
                            }
                            label={globalize.translate('ShareLinkAllowDownload')}
                        />
                        <FormHelperText>
                            {globalize.translate(
                                settings.CanAllowDownload ? 'ShareLinkAllowDownloadHelp' : 'ShareLinkDownloadNotAllowed'
                            )}
                        </FormHelperText>
                    </div>
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>
                    {globalize.translate('ButtonCancel')}
                </Button>
                <Button
                    type='submit'
                    variant='contained'
                    disabled={mutation.isPending || isPasswordMissing}
                >
                    {globalize.translate(isEditing ? 'Save' : 'ButtonCreateShareLink')}
                </Button>
            </DialogActions>
        </form>
    );
};

/** A dialog for creating or editing a share link. */
const ShareLinkDialog: FC<ShareLinkDialogProps> = ({ open, item, shareLink, onClose, onExited }) => {
    const { data: settings, isError } = useShareLinkServerSettings();

    let content;
    if (isError) {
        content = (
            <DialogContent>
                <Alert severity='error'>{globalize.translate('ErrorDefault')}</Alert>
            </DialogContent>
        );
    } else if (!settings) {
        content = <DialogContent><Loading /></DialogContent>;
    } else if (!shareLink && !settings.CanCreate) {
        content = (
            <>
                <DialogContent>
                    <Alert severity='warning'>
                        {globalize.translate(settings.Enabled ? 'ShareLinkErrorNotAllowed' : 'ShareLinksDisabled')}
                    </Alert>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>{globalize.translate('ButtonClose')}</Button>
                </DialogActions>
            </>
        );
    } else {
        content = (
            <ShareLinkForm
                // Reset the form when another link is opened
                key={shareLink?.Id ?? item?.Id ?? undefined}
                settings={settings}
                item={item}
                shareLink={shareLink}
                onClose={onClose}
            />
        );
    }

    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullWidth
            maxWidth='sm'
            slotProps={{ transition: { onExited } }}
        >
            <DialogTitle>
                {shareLink ?
                    globalize.translate('HeaderEditShareLink') :
                    globalize.translate('HeaderShareItem', item?.Name ?? '')}
            </DialogTitle>
            {content}
        </Dialog>
    );
};

export default ShareLinkDialog;
