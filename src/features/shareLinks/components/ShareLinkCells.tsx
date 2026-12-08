import Download from '@mui/icons-material/Download';
import Lock from '@mui/icons-material/Lock';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Tooltip from '@mui/material/Tooltip';
import format from 'date-fns/format';
import type { MRT_Cell, MRT_Row } from 'material-react-table';
import React, { type FC } from 'react';

import { useLocale } from 'hooks/useLocale';
import globalize from 'lib/globalize';

import type { ShareLink } from '../types';

export interface ShareLinkCellProps {
    cell: MRT_Cell<ShareLink>
    row: MRT_Row<ShareLink>
}

const formatLimit = (count: number, limit?: number | null) => (
    limit ? `${count} / ${limit}` : count.toString()
);

export const NameCell: FC<ShareLinkCellProps> = ({ row }) => (
    <Link href={`#/details?id=${row.original.ItemId}`} underline='hover' color='inherit'>
        {row.original.Name || row.original.ItemName}
    </Link>
);

export const StatusCell: FC<ShareLinkCellProps> = ({ row }) => (
    row.original.IsExpired ?
        <Chip size='small' label={globalize.translate('ShareLinkStatusExpired')} /> :
        <Chip size='small' color='success' label={globalize.translate('ShareLinkStatusActive')} />
);

export const PlaysCell: FC<ShareLinkCellProps> = ({ row }) => (
    formatLimit(row.original.PlayCount, row.original.MaxPlays)
);

export const ViewersCell: FC<ShareLinkCellProps> = ({ row }) => (
    formatLimit(row.original.ActiveViewers, row.original.MaxConcurrentViewers)
);

export const OptionsCell: FC<ShareLinkCellProps> = ({ row }) => (
    <Box sx={{ display: 'flex', gap: 1 }}>
        {row.original.HasPassword && (
            <Tooltip title={globalize.translate('ShareLinkHasPassword')}>
                <Lock fontSize='small' />
            </Tooltip>
        )}
        {row.original.AllowDownload && (
            <Tooltip title={globalize.translate('ShareLinkAllowDownload')}>
                <Download fontSize='small' />
            </Tooltip>
        )}
    </Box>
);

/** A date cell that also handles missing dates. */
export const OptionalDateCell: FC<ShareLinkCellProps> = ({ cell }) => {
    const { dateFnsLocale } = useLocale();
    const value = cell.getValue<Date | undefined>();
    return value ? format(value, 'Pp', { locale: dateFnsLocale }) : null;
};

export const ExpiresCell: FC<ShareLinkCellProps> = props => (
    props.cell.getValue<Date | undefined>() ?
        <OptionalDateCell {...props} /> :
        globalize.translate('Never')
);
