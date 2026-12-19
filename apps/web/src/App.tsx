import { Route, Routes } from 'react-router';
import { AppShell } from './app/AppShell.tsx';
import { DashboardPage } from './app/DashboardPage.tsx';
import { HomePage } from './app/HomePage.tsx';
import { LegalPage } from './app/LegalPage.tsx';
import { NotFoundPage } from './app/NotFoundPage.tsx';
import { AuthCallbackPage } from './features/auth/AuthCallbackPage.tsx';
import { LoginPage } from './features/auth/LoginPage.tsx';
import { ProtectedRoute } from './features/auth/ProtectedRoute.tsx';

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/app" element={<DashboardPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;
