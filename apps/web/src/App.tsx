import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router';
import { AppShell } from './app/AppShell.tsx';
import { DashboardPage } from './app/DashboardPage.tsx';
import { HomePage } from './app/HomePage.tsx';
import { LegalPage } from './app/LegalPage.tsx';
import { NotFoundPage } from './app/NotFoundPage.tsx';
import { AuthCallbackPage } from './features/auth/AuthCallbackPage.tsx';
import { LoginPage } from './features/auth/LoginPage.tsx';
import { ProtectedRoute } from './features/auth/ProtectedRoute.tsx';

const RevealDemoPage = lazy(
  () => import('./features/reveal/RevealDemoPage.tsx'),
);
const PublicSurprisePage = lazy(
  () => import('./features/reveal/PublicSurprisePage.tsx'),
);
const BuilderPage = lazy(() => import('./features/builder/BuilderPage.tsx'));

export function App() {
  return (
    <Routes>
      <Route
        path="/demo"
        element={
          <Suspense
            fallback={
              <main
                role="status"
                aria-live="polite"
                className="flex min-h-dvh items-center justify-center bg-surface text-sm text-ink-muted"
              >
                Loading surprise demo...
              </main>
            }
          >
            <RevealDemoPage />
          </Suspense>
        }
      />
      <Route
        path="/s/:token"
        element={
          <Suspense
            fallback={
              <main
                role="status"
                aria-live="polite"
                className="flex min-h-dvh items-center justify-center bg-surface text-sm text-ink-muted"
              >
                Unwrapping your surprise...
              </main>
            }
          >
            <PublicSurprisePage />
          </Suspense>
        }
      />
      <Route element={<AppShell />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/app" element={<DashboardPage />} />
          <Route
            path="/app/new"
            element={
              <Suspense
                fallback={
                  <main
                    role="status"
                    aria-live="polite"
                    className="flex min-h-[50dvh] items-center justify-center text-sm text-ink-muted"
                  >
                    Loading builder...
                  </main>
                }
              >
                <BuilderPage />
              </Suspense>
            }
          />
          <Route
            path="/app/surprises/:id"
            element={
              <Suspense
                fallback={
                  <main
                    role="status"
                    aria-live="polite"
                    className="flex min-h-[50dvh] items-center justify-center text-sm text-ink-muted"
                  >
                    Loading builder...
                  </main>
                }
              >
                <BuilderPage />
              </Suspense>
            }
          />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;
