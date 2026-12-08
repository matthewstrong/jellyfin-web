import Delete from '@mui/icons-material/Delete';
import Edit from '@mui/icons-material/Edit';
import Refresh from '@mui/icons-material/Refresh';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import { useTheme } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import parseISO from 'date-fns/parseISO';
import {
    type MRT_ColumnDef,
    type MRT_Theme,
    MaterialReactTable,
    useMaterialReactTable
} from 'material-react-table';
import React, { type FC, useCallback, useMemo, useState } from 'react';

import ConfirmDialog from 'components/ConfirmDialog';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useDeleteShareLink, useRegenerateShareLinkToken } from '../api/useShareLinkMutations';
import type { ShareLink } from '../types';
import { getShareLinkUrl } from '../utils/shareLinkUrl';
import {
    ExpiresCell,
    NameCell,
    OptionalDateCell,
    OptionsCell,
    PlaysCell,
    StatusCell,
    ViewersCell
} from './ShareLinkCells';
import ShareLinkDialog from './ShareLinkDialog';
import ShareLinkUrl from './ShareLinkUrl';

interface ShareLinksTableProps {
    shareLinks: ShareLink[]
    isLoading?: boolean
    /** Whether to show the owner of each link. Used for the administrator overview. */
    showOwner?: boolean
}

const ShareLinksTable: FC<ShareLinksTableProps> = ({ shareLinks, isLoading, showOwner = false }) => {
    const { api } = useApi();
    const theme = useTheme();
    const deleteShareLink = useDeleteShareLink();
    const regenerateToken = useRegenerateShareLinkToken();

    const [ editShareLink, setEditShareLink ] = useState<ShareLink>();
    const [ deleteTarget, setDeleteTarget ] = useState<ShareLink>();
    const [ regenerateTarget, setRegenerateTarget ] = useState<ShareLink>();
    const [ newUrl, setNewUrl ] = useState<{ url: string, title?: string | null }>();

    const columns = useMemo<MRT_ColumnDef<ShareLink>[]>(() => {
        const result: MRT_ColumnDef<ShareLink>[] = [
            {
                id: 'Name',
                accessorFn: link => link.Name || link.ItemName || '',
                header: globalize.translate('LabelName'),
                Cell: NameCell,
                size: 220
            },
            {
                id: 'Status',
                accessorFn: link => (link.IsExpired ? 'expired' : 'active'),
                header: globalize.translate('LabelStatus'),
                Cell: StatusCell,
                filterVariant: 'select',
                size: 120
            },
            {
                id: 'Plays',
                accessorFn: link => link.PlayCount,
                header: globalize.translate('ShareLinkPlays'),
                Cell: PlaysCell,
                size: 100
            },
            {
                id: 'Viewers',
                accessorFn: link => link.ActiveViewers,
                header: globalize.translate('ShareLinkViewers'),
                Cell: ViewersCell,
                size: 100
            },
            {
                id: 'Options',
                header: globalize.translate('HeaderOptions'),
                enableSorting: false,
                enableColumnFilter: false,
                Cell: OptionsCell,
                size: 90
            },
            {
                id: 'DateExpires',
                accessorFn: link => (link.DateExpires ? parseISO(link.DateExpires) : undefined),
                header: globalize.translate('LabelShareLinkExpires'),
                Cell: ExpiresCell,
                sortUndefined: 'last',
                enableColumnFilter: false
            },
            {
                id: 'DateCreated',
                accessorFn: link => parseISO(link.DateCreated),
                header: globalize.translate('LabelDateCreated'),
                Cell: OptionalDateCell,
                enableColumnFilter: false
            },
            {
                id: 'DateLastPlayed',
                accessorFn: link => (link.DateLastPlayed ? parseISO(link.DateLastPlayed) : undefined),
                header: globalize.translate('LabelLastPlayed'),
                Cell: OptionalDateCell,
                sortUndefined: 'last',
                enableColumnFilter: false
            }
        ];

        if (showOwner) {
            result.splice(1, 0, {
                id: 'UserName',
                accessorKey: 'UserName',
                header: globalize.translate('LabelUser'),
                filterVariant: 'select',
                size: 140
            });
        }

        return result;
    }, [ showOwner ]);

    // NOTE: We need to provide a custom theme due to a MRT bug causing the initial theme to always be used
    // https://github.com/KevinVandy/material-react-table/issues/1429
    const mrtTheme = useMemo<Partial<MRT_Theme>>(() => ({
        baseBackgroundColor: theme.palette.background.paper
    }), [ theme ]);

    const table = useMaterialReactTable({
        mrtTheme,
        columns,
        data: shareLinks,
        getRowId: link => link.Id,
        state: { isLoading },
        initialState: {
            sorting: [ { id: 'DateCreated', desc: true } ]
        },
        enableColumnResizing: true,
        enableRowActions: true,
        positionActionsColumn: 'last',
        displayColumnDefOptions: {
            'mrt-row-actions': {
                header: '',
                size: 130
            }
        },
        renderEmptyRowsFallback: () => (
            <Box sx={{ padding: 2, textAlign: 'center' }}>
                {globalize.translate('MessageNoShareLinks')}
            </Box>
        ),
        renderRowActions: ({ row }) => (
            <Box sx={{ display: 'flex' }}>
                <Tooltip title={globalize.translate('Edit')}>
                    <IconButton onClick={() => setEditShareLink(row.original)}>
                        <Edit />
                    </IconButton>
                </Tooltip>
                <Tooltip title={globalize.translate('ButtonRegenerateShareLink')}>
                    <IconButton onClick={() => setRegenerateTarget(row.original)}>
                        <Refresh />
                    </IconButton>
                </Tooltip>
                <Tooltip title={globalize.translate('Delete')}>
                    <IconButton color='error' onClick={() => setDeleteTarget(row.original)}>
                        <Delete />
                    </IconButton>
                </Tooltip>
            </Box>
        )
    });

    const onEditClose = useCallback(() => setEditShareLink(undefined), []);
    const onDeleteCancel = useCallback(() => setDeleteTarget(undefined), []);
    const onRegenerateCancel = useCallback(() => setRegenerateTarget(undefined), []);
    const onNewUrlClose = useCallback(() => setNewUrl(undefined), []);

    const onDeleteConfirm = useCallback(() => {
        if (!deleteTarget) return;
        deleteShareLink.mutate(deleteTarget.Id, {
            onSettled: () => setDeleteTarget(undefined)
        });
    }, [ deleteShareLink, deleteTarget ]);

    const onRegenerateConfirm = useCallback(() => {
        if (!regenerateTarget || !api) return;
        regenerateToken.mutate(regenerateTarget.Id, {
            onSuccess: result => setNewUrl({
                url: getShareLinkUrl(api, result.Token),
                title: result.ShareLink.Name || result.ShareLink.ItemName
            }),
            onSettled: () => setRegenerateTarget(undefined)
        });
    }, [ api, regenerateTarget, regenerateToken ]);

    return (
        <>
            <MaterialReactTable table={table} />

            <ShareLinkDialog
                open={!!editShareLink}
                shareLink={editShareLink}
                onClose={onEditClose}
            />

            <ConfirmDialog
                open={!!deleteTarget}
                title={globalize.translate('HeaderDeleteShareLink')}
                text={globalize.translate('MessageConfirmDeleteShareLink')}
                confirmButtonColor='error'
                confirmButtonText={globalize.translate('Delete')}
                onConfirm={onDeleteConfirm}
                onCancel={onDeleteCancel}
            />

            <ConfirmDialog
                open={!!regenerateTarget}
                title={globalize.translate('ButtonRegenerateShareLink')}
                text={globalize.translate('MessageConfirmRegenerateShareLink')}
                confirmButtonColor='warning'
                confirmButtonText={globalize.translate('ButtonRegenerateShareLink')}
                onConfirm={onRegenerateConfirm}
                onCancel={onRegenerateCancel}
            />

            <Dialog open={!!newUrl} onClose={onNewUrlClose} fullWidth maxWidth='sm'>
                <DialogTitle>{globalize.translate('HeaderNewShareLink')}</DialogTitle>
                <DialogContent>
                    {newUrl && <ShareLinkUrl url={newUrl.url} title={newUrl.title} />}
                </DialogContent>
                <DialogActions>
                    <Button onClick={onNewUrlClose}>{globalize.translate('ButtonDone')}</Button>
                </DialogActions>
            </Dialog>
        </>
    );
};

export default ShareLinksTable;
