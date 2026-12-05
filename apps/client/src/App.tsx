import type { AuthUser } from '@savent/contracts';
import { useEffect, useState } from 'react';

import { fetchCurrentUser } from './api/auth';
import { sessionExpiredEvent } from './api/client';
import { AuthPage } from './components/AuthPage';
import { Workspace } from './Workspace';
import './App.css';

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchCurrentUser(controller.signal)
      .then((currentUser) => {
        if (!controller.signal.aborted) setUser(currentUser);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setSessionError(
            error instanceof Error
              ? error.message
              : 'Savent could not restore your session.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsRestoringSession(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
      setSessionError('Your session expired. Sign in again to continue.');
    };
    window.addEventListener(sessionExpiredEvent, handleSessionExpired);
    return () =>
      window.removeEventListener(sessionExpiredEvent, handleSessionExpired);
  }, []);

  if (isRestoringSession) {
    return (
      <main className="session-loading" aria-live="polite">
        <span className="brand-mark">S</span>
        <span className="spinner" aria-hidden="true" />
        Restoring your secure session…
      </main>
    );
  }

  if (!user) {
    return (
      <>
        {sessionError ? (
          <div className="session-banner" role="alert">
            {sessionError}
          </div>
        ) : null}
        <AuthPage
          onAuthenticated={(authenticatedUser) => {
            setSessionError(null);
            setUser(authenticatedUser);
          }}
        />
      </>
    );
  }

  return <Workspace user={user} onSignedOut={() => setUser(null)} />;
}

export default App;
