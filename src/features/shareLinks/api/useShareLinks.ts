import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { getShareLinks } from './shareLinksApi';

export const QUERY_KEY = 'ShareLinks';

/**
 * Gets share links.
 * @param userId The user to get the links of. Administrators get the links of all users when this is omitted.
 */
export const useShareLinks = (userId?: string) => {
    const { api } = useApi();

    return useQuery({
        queryKey: [ QUERY_KEY, userId ?? 'all' ],
        queryFn: ({ signal }) => getShareLinks(api!, userId, { signal }),
        enabled: !!api
    });
};
