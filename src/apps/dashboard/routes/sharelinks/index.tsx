import type { ServerConfiguration } from '@jellyfin/sdk/lib/generated-client/models/server-configuration';
import { getSystemApi } from '@jellyfin/sdk/lib/utils/api/system-api';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React from 'react';
import { type ActionFunctionArgs, Form, useActionData, useNavigation } from 'react-router-dom';

import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import ShareLinksTable from 'features/shareLinks/components/ShareLinksTable';
import { useShareLinks } from 'features/shareLinks/api/useShareLinks';
import { SETTINGS_QUERY_KEY } from 'features/shareLinks/api/useShareLinkServerSettings';
import { QUERY_KEY, useConfiguration } from 'hooks/useConfiguration';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import type { ActionData } from 'types/actionData';
import { queryClient } from 'utils/query/queryClient';

// NOTE: Remove once the SDK includes the share link options.
interface ShareLinkOptions {
    Enabled?: boolean
    MaxLifetimeDays?: number
    RequirePassword?: boolean
    AllowDownloads?: boolean
}

type ConfigurationWithShareLinks = ServerConfiguration & { ShareLinkOptions?: ShareLinkOptions };

export const action = async ({ request }: ActionFunctionArgs) => {
    const api = ServerConnections.getApi();
    if (!api) throw new Error('No Api instance available');

    const { data } = await getSystemApi(api).getConfiguration();
    const config = data as ConfigurationWithShareLinks;
    const formData = await request.formData();

    config.ShareLinkOptions = {
        ...config.ShareLinkOptions,
        Enabled: formData.get('Enabled') === 'on',
        MaxLifetimeDays: Math.max(0, parseInt(formData.get('MaxLifetimeDays')?.toString() || '0', 10) || 0),
        RequirePassword: formData.get('RequirePassword') === 'on',
        AllowDownloads: formData.get('AllowDownloads') === 'on'
    };

    await getSystemApi(api)
        .updateConfiguration({ serverConfiguration: config });

    void queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] });
    void queryClient.invalidateQueries({ queryKey: [ SETTINGS_QUERY_KEY ] });

    return {
        isSaved: true
    };
};

export const Component = () => {
    const navigation = useNavigation();
    const actionData = useActionData() as ActionData | undefined;
    const isSubmitting = navigation.state === 'submitting';

    const { isPending: isConfigurationPending, isError: isConfigurationError, data } = useConfiguration();
    const { data: shareLinks, isLoading: isShareLinksLoading, isError: isShareLinksError } = useShareLinks();

    if (isConfigurationPending) {
        return <Loading />;
    }

    const options = (data as ConfigurationWithShareLinks | undefined)?.ShareLinkOptions;

    return (
        <Page
            id='shareLinksPage'
            title={globalize.translate('HeaderShareLinks')}
            className='mainAnimatedPage type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={3}>
                    <Typography variant='h1'>
                        {globalize.translate('HeaderShareLinks')}
                    </Typography>
                    <Typography>
                        {globalize.translate('HeaderShareLinksHelp')}
                    </Typography>

                    {isConfigurationError ? (
                        <Alert severity='error'>{globalize.translate('ShareLinksLoadError')}</Alert>
                    ) : (
                        <Form method='POST'>
                            <Stack spacing={3}>
                                {!isSubmitting && actionData?.isSaved && (
                                    <Alert severity='success'>
                                        {globalize.translate('SettingsSaved')}
                                    </Alert>
                                )}

                                <Box>
                                    <FormControlLabel
                                        control={<Switch name='Enabled' defaultChecked={!!options?.Enabled} />}
                                        label={globalize.translate('LabelEnableShareLinks')}
                                    />
                                    <FormHelperText>{globalize.translate('LabelEnableShareLinksHelp')}</FormHelperText>
                                </Box>

                                <TextField
                                    label={globalize.translate('LabelShareLinkMaxLifetimeDays')}
                                    name='MaxLifetimeDays'
                                    type='number'
                                    defaultValue={options?.MaxLifetimeDays ?? 30}
                                    helperText={globalize.translate('LabelShareLinkMaxLifetimeDaysHelp')}
                                    slotProps={{ htmlInput: { min: 0, step: 1, required: true } }}
                                />

                                <Box>
                                    <FormControlLabel
                                        control={<Switch name='RequirePassword' defaultChecked={!!options?.RequirePassword} />}
                                        label={globalize.translate('LabelShareLinkRequirePassword')}
                                    />
                                    <FormHelperText>{globalize.translate('LabelShareLinkRequirePasswordHelp')}</FormHelperText>
                                </Box>

                                <Box>
                                    <FormControlLabel
                                        control={<Switch name='AllowDownloads' defaultChecked={options?.AllowDownloads ?? true} />}
                                        label={globalize.translate('LabelShareLinkAllowDownloads')}
                                    />
                                    <FormHelperText>{globalize.translate('LabelShareLinkAllowDownloadsHelp')}</FormHelperText>
                                </Box>

                                <Button type='submit' size='large' disabled={isSubmitting}>
                                    {globalize.translate('Save')}
                                </Button>
                            </Stack>
                        </Form>
                    )}

                    <Typography variant='h2'>
                        {globalize.translate('HeaderAllShareLinks')}
                    </Typography>
                    {isShareLinksError ? (
                        <Alert severity='error'>{globalize.translate('ShareLinksLoadError')}</Alert>
                    ) : (
                        <ShareLinksTable
                            shareLinks={shareLinks ?? []}
                            isLoading={isShareLinksLoading}
                            showOwner
                        />
                    )}
                </Stack>
            </Box>
        </Page>
    );
};

Component.displayName = 'ShareLinksPage';
