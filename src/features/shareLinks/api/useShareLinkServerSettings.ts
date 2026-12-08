import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { getShareLinkServerSettings } from './shareLinksApi';

export const SETTINGS_QUERY_KEY = 'ShareLinkServerSettings';

export const useShareLinkServerSettings = () => {
    const { api, user } = useApi();

    return useQuery({
        queryKey: [ SETTINGS_QUERY_KEY, user?.Id ],
        queryFn: ({ signal }) => getShareLinkServerSettings(api!, { signal }),
        enabled: !!api && !!user?.Id
    });
};
