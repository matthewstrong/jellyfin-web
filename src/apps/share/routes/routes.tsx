import type { RouteObject } from 'react-router-dom';

import ErrorBoundary from 'components/router/ErrorBoundary';
import { SHARE_ROUTE_PATH } from 'features/shareLinks/utils/shareLinkUrl';

export const SHARE_APP_PATHS = {
    Share: SHARE_ROUTE_PATH
};

/**
 * Routes of the page that share link recipients open.
 * These routes do not require a signed in user, so they must not be wrapped in ConnectionRequired.
 */
export const SHARE_APP_ROUTES: RouteObject[] = [
    {
        path: `${SHARE_APP_PATHS.Share}/:token`,
        lazy: () => import('./share'),
        ErrorBoundary
    }
];
