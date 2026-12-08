import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import type { ShareLinkSettings } from '../types';
import { createShareLink, deleteShareLink, regenerateShareLinkToken, updateShareLink } from './shareLinksApi';
import { QUERY_KEY } from './useShareLinks';

const invalidateShareLinks = () => queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] });

export const useCreateShareLink = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: ({ itemId, settings }: { itemId: string, settings: ShareLinkSettings }) => (
            createShareLink(api!, itemId, settings)
        ),
        onSuccess: invalidateShareLinks
    });
};

export const useUpdateShareLink = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: ({ shareLinkId, settings }: { shareLinkId: string, settings: ShareLinkSettings }) => (
            updateShareLink(api!, shareLinkId, settings)
        ),
        onSuccess: invalidateShareLinks
    });
};

export const useRegenerateShareLinkToken = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: (shareLinkId: string) => regenerateShareLinkToken(api!, shareLinkId),
        onSuccess: invalidateShareLinks
    });
};

export const useDeleteShareLink = () => {
    const { api } = useApi();

    return useMutation({
        mutationFn: (shareLinkId: string) => deleteShareLink(api!, shareLinkId),
        onSuccess: invalidateShareLinks
    });
};
