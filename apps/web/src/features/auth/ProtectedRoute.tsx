import { Navigate, Outlet, useLocation } from 'react-router';
import { getSafeRedirectPath } from './safeRedirect.ts';
import { useAuth } from './useAuth.ts';

export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 py-12"
      >
        <div className="h-6 w-40 animate-pulse rounded bg-border-subtle" />
        <div className="h-4 w-72 animate-pulse rounded bg-border-subtle" />
        <span className="sr-only">Checking sign-in status...</span>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    const requestedPath = getSafeRedirectPath(
      `${location.pathname}${location.search}`,
    );
    const loginPath = `/login?next=${encodeURIComponent(requestedPath)}`;
    return <Navigate to={loginPath} replace />;
  }

  return <Outlet />;
}
