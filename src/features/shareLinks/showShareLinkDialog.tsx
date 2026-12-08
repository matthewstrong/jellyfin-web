import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import React, { type FC, useCallback, useState } from 'react';

import { renderComponent } from 'utils/reactUtils';

import ShareLinkDialog from './components/ShareLinkDialog';

interface ShareLinkDialogHostProps {
    item: BaseItemDto
    onClosed: () => void
}

const ShareLinkDialogHost: FC<ShareLinkDialogHostProps> = ({ item, onClosed }) => {
    const [ open, setOpen ] = useState(true);
    const onClose = useCallback(() => setOpen(false), []);

    return (
        <ShareLinkDialog
            open={open}
            item={item}
            onClose={onClose}
            onExited={onClosed}
        />
    );
};

/**
 * Shows the dialog for creating a share link from outside of a React tree, e.g. the item context menu.
 * @param item The item to share.
 * @returns A promise that resolves when the dialog is closed.
 */
export const showShareLinkDialog = (item: BaseItemDto) => new Promise<void>(resolve => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const onClosed = () => {
        unmount();
        container.remove();
        resolve();
    };

    const unmount = renderComponent(ShareLinkDialogHost, { item, onClosed }, container);
});
