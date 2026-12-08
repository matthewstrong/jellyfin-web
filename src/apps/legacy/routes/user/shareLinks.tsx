import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React from 'react';

import Page from 'components/Page';
import { useShareLinks } from 'features/shareLinks/api/useShareLinks';
import { useShareLinkServerSettings } from 'features/shareLinks/api/useShareLinkServerSettings';
import ShareLinksTable from 'features/shareLinks/components/ShareLinksTable';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

/** Lists the share links of the current user. */
export const Component = () => {
    const { user } = useApi();
    const { data: settings } = useShareLinkServerSettings();
    const { data: shareLinks, isLoading, isError } = useShareLinks(user?.Id);

    return (
        <Page
            id='myShareLinksPage'
            title={globalize.translate('HeaderMyShareLinks')}
            className='mainAnimatedPage libraryPage userPreferencesPage noSecondaryNavPage'
        >
            <Box className='padded-left padded-right padded-bottom-page padded-top'>
                <Stack spacing={2}>
                    <Typography variant='h2' component='h1'>
                        {globalize.translate('HeaderMyShareLinks')}
                    </Typography>
                    <Typography>
                        {globalize.translate('HeaderMyShareLinksHelp')}
                    </Typography>

                    {settings && !settings.Enabled && (
                        <Alert severity='info'>{globalize.translate('ShareLinksDisabled')}</Alert>
                    )}

                    {isError ? (
                        <Alert severity='error'>{globalize.translate('ShareLinksLoadError')}</Alert>
                    ) : (
                        <ShareLinksTable
                            shareLinks={shareLinks ?? []}
                            isLoading={isLoading || !user}
                        />
                    )}
                </Stack>
            </Box>
        </Page>
    );
};

Component.displayName = 'MyShareLinksPage';
