import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, logout } from './api/auth';
import { sessionExpiredEvent } from './api/client';
import { fetchTransactionOptions, fetchTransactions } from './api/transactions';
import App from './App';
import { NotificationProvider } from './components/Notifications';
import { ThemeProvider } from './components/ThemeProvider';

vi.mock('./api/auth', () => ({
  fetchCurrentUser: vi.fn(),
  logout: vi.fn(),
}));
vi.mock('./api/transactions', () => ({
  createTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
  fetchTransactionOptions: vi.fn(),
  fetchTransactions: vi.fn(),
  updateTransaction: vi.fn(),
}));
vi.mock('./components/Accounts', () => ({
  Accounts: () => <h1>Accounts workspace</h1>,
}));
vi.mock('./components/AuthPage', () => ({
  AuthPage: () => <h1>Sign in to Savent</h1>,
}));
vi.mock('./components/Categories', () => ({
  Categories: () => <h1>Categories workspace</h1>,
}));
vi.mock('./components/Dashboard', () => ({
  Dashboard: ({ view }: { view: string }) => <h1>{view} workspace</h1>,
}));
vi.mock('./features/transactions/TransactionForm', () => ({
  TransactionForm: () => <div>Transaction form</div>,
}));
vi.mock('./features/transactions/TransactionList', () => ({
  TransactionList: () => <div>Transaction list</div>,
}));

function renderApp() {
  return render(
    <ThemeProvider>
      <NotificationProvider>
        <App />
      </NotificationProvider>
    </ThemeProvider>,
  );
}

describe('App shell', () => {
  beforeEach(() => {
    window.location.hash = '#overview';
    vi.clearAllMocks();
    vi.mocked(logout).mockReset();
    vi.mocked(fetchCurrentUser).mockResolvedValue({
      id: '5bba1e8a-bd9b-498e-b243-220684364115',
      name: 'Ava Nguyen',
      email: 'demo@savent.app',
    });
    vi.mocked(fetchTransactionOptions).mockResolvedValue({
      accounts: [],
      categories: [],
    });
    vi.mocked(fetchTransactions).mockResolvedValue({
      data: [],
      pagination: { page: 1, pageSize: 10, totalItems: 0, totalPages: 0 },
      summary: { income: '0.00', expenses: '0.00' },
    });
  });

  it('switches focused workspaces without fetching hidden transactions', async () => {
    const user = userEvent.setup();
    renderApp();

    expect(await screen.findByText('overview workspace')).toBeInTheDocument();
    expect(fetchTransactions).not.toHaveBeenCalled();

    await user.click(screen.getByRole('link', { name: 'Accounts' }));
    expect(screen.getByText('Accounts workspace')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Accounts' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await user.click(screen.getByRole('link', { name: 'Transactions' }));
    expect(await screen.findByText('Transaction list')).toBeInTheDocument();
    expect(fetchTransactions).toHaveBeenCalledOnce();
  });

  it('returns to sign-in when an authenticated session expires', async () => {
    renderApp();
    expect(await screen.findByText('overview workspace')).toBeInTheDocument();

    window.dispatchEvent(new Event(sessionExpiredEvent));

    await waitFor(() =>
      expect(screen.getByText('Sign in to Savent')).toBeInTheDocument(),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your session expired. Sign in again to continue.',
    );
  });

  it('clears another open workspace when sign-out succeeds in a peer tab', async () => {
    const user = userEvent.setup();
    vi.mocked(logout).mockResolvedValueOnce({ success: true });
    const origin = renderApp();
    const peer = renderApp();

    const signOut = await within(origin.container).findByRole('button', {
      name: 'Sign out',
    });
    await within(peer.container).findByRole('button', { name: 'Sign out' });
    await user.click(signOut);

    expect(
      await within(peer.container).findByText('Sign in to Savent'),
    ).toBeInTheDocument();
    expect(screen.queryByText('overview workspace')).not.toBeInTheDocument();
  });

  it('keeps account options errors visible when transaction history loads and retries them', async () => {
    const user = userEvent.setup();
    window.location.hash = '#transactions';
    vi.mocked(fetchTransactionOptions).mockRejectedValueOnce(
      new Error('Options unavailable'),
    );
    renderApp();

    expect(await screen.findByText('Transaction list')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Options unavailable');
    expect(
      screen.queryByText('Preparing transaction form…'),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
    );
    expect(fetchTransactionOptions).toHaveBeenCalledTimes(2);
  });

  it('can apply unchanged filters without leaving history stuck loading', async () => {
    const user = userEvent.setup();
    window.location.hash = '#transactions';
    renderApp();

    await screen.findByText('Transaction list');
    const apply = screen.getByRole('button', { name: 'Apply filters' });
    await user.click(apply);
    await screen.findByText('Transaction list');
    await user.click(apply);
    expect(await screen.findByText('Transaction list')).toBeInTheDocument();
    expect(fetchTransactions).toHaveBeenCalledTimes(3);
  });

  it('shows a sign-out failure from the overview', async () => {
    const user = userEvent.setup();
    vi.mocked(logout).mockRejectedValueOnce(new Error('Could not sign out'));
    renderApp();

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not sign out',
    );
    expect(
      screen.getByRole('heading', { name: 'overview workspace' }),
    ).toBeInTheDocument();
  });
});
