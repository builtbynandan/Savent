import type { AuthUser } from '@savent/contracts';
import { useEffect, useRef, useState } from 'react';

import { fetchCurrentUser } from './api/auth';
import { sessionExpiredEvent } from './api/client';
import { AuthPage } from './components/AuthPage';
import { Workspace } from './Workspace';
import './App.css';

const sessionChannelName = 'savent-session';

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const sessionChannel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const channel =
      typeof BroadcastChannel === 'function'
        ? new BroadcastChannel(sessionChannelName)
        : null;
    sessionChannel.current = channel;
    if (channel) {
      channel.onmessage = (event: MessageEvent<unknown>) => {
        if (event.data !== 'signed-out') return;
        controller.abort();
        setIsRestoringSession(false);
        setUser(null);
        setSessionError(null);
      };
    }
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
    return () => {
      controller.abort();
      channel?.close();
      sessionChannel.current = null;
    };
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

  return (
    <Workspace
      user={user}
      onSignedOut={() => {
        setUser(null);
        sessionChannel.current?.postMessage('signed-out');
      }}
    />
  );
}

export default App;
