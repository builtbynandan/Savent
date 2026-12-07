import {
  type AuthUser,
  type Transaction,
  type TransactionsResponse,
} from '@savent/contracts';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { logout } from './api/auth';
import { ApiError } from './api/client';
import {
  createTransaction,
  deleteTransaction,
  fetchTransactionOptions,
  fetchTransactions,
  updateTransaction,
} from './api/transactions';
import { Accounts } from './components/Accounts';
import { Categories } from './components/Categories';
import { Dashboard } from './components/Dashboard';
import { useNotifications } from './components/notification-context';
import { ThemeToggle } from './components/ThemeProvider';
import { useDialogFocus } from './hooks/useDialogFocus';
import { TransactionDetails } from './features/transactions/TransactionDetails';
import {
  TransactionFilters,
  type Filters,
} from './features/transactions/TransactionFilters';
import { TransactionForm } from './features/transactions/TransactionForm';
import { TransactionList } from './features/transactions/TransactionList';
import { formatTransactionTotal } from './features/transactions/format-currency';

type Options = Awaited<ReturnType<typeof fetchTransactionOptions>>;
const emptyFilters: Filters = {
  search: '',
  type: undefined,
  accountId: undefined,
  categoryId: undefined,
  dateFrom: undefined,
  dateTo: undefined,
  sort: 'date_desc',
};

const emptyResult: TransactionsResponse = {
  data: [],
  pagination: { page: 1, pageSize: 10, totalItems: 0, totalPages: 0 },
  summary: { income: '0.00', expenses: '0.00' },
};

const navigationItems = [
  ['overview', 'Overview'],
  ['accounts', 'Accounts'],
  ['categories', 'Categories'],
  ['transactions', 'Transactions'],
  ['reports', 'Reports'],
] as const;

type AppSection = (typeof navigationItems)[number][0];

function sectionFromLocation(): AppSection {
  const hash = window.location.hash.slice(1);
  return (
    navigationItems.find(([section]) => section === hash)?.[0] ?? 'overview'
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

type WorkspaceProps = {
  user: AuthUser;
  onSignedOut: () => void;
};

export function Workspace({ user, onSignedOut }: WorkspaceProps) {
  const { notify } = useNotifications();
  const pendingCreate = useRef<{
    fingerprint: string;
    requestId: string;
  } | null>(null);
  const [result, setResult] = useState<TransactionsResponse>(emptyResult);
  const [options, setOptions] = useState<Options>({
    accounts: [],
    categories: [],
  });
  const [draftFilters, setDraftFilters] = useState<Filters>(emptyFilters);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Transaction | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [activeSection, setActiveSection] = useState(sectionFromLocation);
  const editingDialogRef = useDialogFocus(Boolean(editing), () =>
    setEditing(null),
  );
  const deletingDialogRef = useDialogFocus(Boolean(deleting), () =>
    setDeleting(null),
  );

  useEffect(() => {
    const updateActiveSection = () => setActiveSection(sectionFromLocation());
    window.addEventListener('hashchange', updateActiveSection);
    return () => window.removeEventListener('hashchange', updateActiveSection);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchTransactionOptions(controller.signal)
      .then((nextOptions) => {
        if (controller.signal.aborted) return;
        setOptions(nextOptions);
        setOptionsError(null);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setOptionsError(
            error instanceof Error
              ? error.message
              : 'Could not load form options.',
          );
        }
      });
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    if (activeSection !== 'transactions') return;
    const controller = new AbortController();

    fetchTransactions({ ...filters, page, pageSize }, controller.signal)
      .then((nextResult) => {
        if (controller.signal.aborted) return;
        setResult(nextResult);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Savent could not load your transactions.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [activeSection, filters, page, pageSize, reloadKey]);

  function refreshTransactions() {
    setIsLoading(true);
    setLoadError(null);
    setReloadKey((current) => current + 1);
  }

  function changePage(nextPage: number) {
    setIsLoading(true);
    setLoadError(null);
    setPage(nextPage);
  }

  async function handleCreate(input: Parameters<typeof createTransaction>[0]) {
    const fingerprint = JSON.stringify(input);
    if (pendingCreate.current?.fingerprint !== fingerprint) {
      pendingCreate.current = { fingerprint, requestId: crypto.randomUUID() };
    }
    await createTransaction({
      ...input,
      requestId: pendingCreate.current.requestId,
    });
    pendingCreate.current = null;
    notify('Transaction added.');
    setPage(1);
    refreshTransactions();
  }

  async function handleUpdate(input: Parameters<typeof updateTransaction>[1]) {
    if (!editing) return;
    try {
      await updateTransaction(editing.id, {
        ...input,
        expectedUpdatedAt: editing.updatedAt,
      });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'TRANSACTION_CHANGED')
        refreshTransactions();
      throw error;
    }
    notify('Transaction updated.');
    setEditing(null);
    refreshTransactions();
  }

  async function handleDelete() {
    if (!deleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteTransaction(deleting.id);
      notify('Transaction deleted.');
      setDeleting(null);
      if (result.data.length === 1 && page > 1) setPage(page - 1);
      refreshTransactions();
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : 'The transaction could not be deleted.',
      );
    } finally {
      setIsDeleting(false);
    }
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setLoadError(null);
    setFilters({ ...draftFilters });
    setPage(1);
  }

  function clearFilters() {
    setIsLoading(true);
    setLoadError(null);
    setDraftFilters(emptyFilters);
    setFilters({ ...emptyFilters });
    setPage(1);
  }

  async function handleLogout() {
    setIsSigningOut(true);
    setSignOutError(null);
    try {
      await logout();
      notify('You have signed out.');
      onSignedOut();
    } catch (error) {
      setSignOutError(
        error instanceof Error ? error.message : 'Could not sign out.',
      );
      setIsSigningOut(false);
    }
  }

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        Skip to main content
      </a>
      <header className="topbar">
        <a className="brand" href="#overview">
          <span aria-hidden="true" className="brand-mark">
            S
          </span>
          <span>Savent</span>
        </a>
        <nav aria-label="Primary navigation">
          {navigationItems.map(([section, label]) => (
            <a
              aria-current={activeSection === section ? 'page' : undefined}
              className={activeSection === section ? 'active' : undefined}
              href={`#${section}`}
              key={section}
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="profile">
          <ThemeToggle compact />
          <span className="avatar">{initials(user.name)}</span>
          <span className="profile-details">
            <strong>{user.name}</strong>
            <small>{user.email}</small>
          </span>
          <button
            className="profile-logout"
            disabled={isSigningOut}
            onClick={() => void handleLogout()}
            type="button"
          >
            {isSigningOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        {signOutError ? (
          <p className="session-banner" role="alert">
            {signOutError}
          </p>
        ) : null}

        {optionsError &&
        (activeSection === 'overview' || activeSection === 'transactions') ? (
          <section className="load-error" role="alert">
            <strong>We couldn’t load your account and category options.</strong>
            <span>{optionsError}</span>
            <button
              className="secondary-button"
              onClick={refreshTransactions}
              type="button"
            >
              Try again
            </button>
          </section>
        ) : null}
        {activeSection === 'overview' || activeSection === 'reports' ? (
          <Dashboard
            categories={options.categories}
            reloadKey={reloadKey}
            view={activeSection === 'reports' ? 'reports' : 'overview'}
          />
        ) : null}

        {activeSection === 'accounts' ? (
          <Accounts reloadKey={reloadKey} onChanged={refreshTransactions} />
        ) : null}

        {activeSection === 'categories' ? (
          <Categories reloadKey={reloadKey} onChanged={refreshTransactions} />
        ) : null}

        {activeSection === 'transactions' ? (
          <>
            <section className="page-heading" id="transactions">
              <div>
                <p className="eyebrow">Money activity</p>
                <h1>Transactions</h1>
                <p>
                  Search, review and manage every dollar moving through your
                  accounts.
                </p>
              </div>
              <div
                className="summary-cards"
                aria-label="Filtered transaction summary"
                role="group"
              >
                <article>
                  <span>Income</span>
                  <strong className="positive">
                    {formatTransactionTotal(result.summary.income, 'income')}
                  </strong>
                </article>
                <article>
                  <span>Expenses</span>
                  <strong>
                    {formatTransactionTotal(result.summary.expenses, 'expense')}
                  </strong>
                </article>
              </div>
            </section>

            {loadError ? (
              <section className="load-error" role="alert">
                <strong>We couldn’t load your transactions.</strong>
                <span>{loadError}</span>
                <button
                  className="secondary-button"
                  onClick={refreshTransactions}
                  type="button"
                >
                  Try again
                </button>
              </section>
            ) : null}

            <TransactionFilters
              draftFilters={draftFilters}
              options={options}
              onChange={setDraftFilters}
              onSubmit={applyFilters}
              onClear={clearFilters}
            />

            <div className="content-grid">
              <section className="panel transaction-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">Activity</p>
                    <h2>Transaction history</h2>
                  </div>
                  <span className="record-count">
                    {result.pagination.totalItems}{' '}
                    {result.pagination.totalItems === 1 ? 'record' : 'records'}
                  </span>
                </div>
                {isLoading ? (
                  <div className="loading-state" aria-live="polite">
                    <span className="spinner" aria-hidden="true" />
                    Loading transactions…
                  </div>
                ) : (
                  <TransactionList
                    transactions={result.data}
                    onView={setViewing}
                    onEdit={setEditing}
                    onDelete={(transaction) => {
                      setDeleteError(null);
                      setDeleting(transaction);
                    }}
                  />
                )}
                <div className="pagination" aria-label="Transaction pages">
                  <label>
                    Rows{' '}
                    <select
                      value={pageSize}
                      onChange={(event) => {
                        setIsLoading(true);
                        setLoadError(null);
                        setPageSize(Number(event.target.value));
                        setPage(1);
                      }}
                    >
                      <option value="5">5</option>
                      <option value="10">10</option>
                      <option value="20">20</option>
                    </select>
                  </label>
                  <span>
                    Page{' '}
                    {result.pagination.totalPages === 0
                      ? 0
                      : result.pagination.page}{' '}
                    of {result.pagination.totalPages}
                  </span>
                  <div>
                    <button
                      className="secondary-button"
                      disabled={page <= 1 || isLoading}
                      onClick={() => changePage(page - 1)}
                      type="button"
                    >
                      Previous
                    </button>
                    <button
                      className="secondary-button"
                      disabled={
                        page >= result.pagination.totalPages || isLoading
                      }
                      onClick={() => changePage(page + 1)}
                      type="button"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </section>

              <aside className="panel form-panel">
                {optionsError ? null : options.accounts.length === 0 ? (
                  <div className="loading-state">
                    <span className="spinner" aria-hidden="true" />
                    Preparing transaction form…
                  </div>
                ) : (
                  <TransactionForm
                    accounts={options.accounts}
                    categories={options.categories}
                    onSubmit={handleCreate}
                  />
                )}
              </aside>
            </div>
          </>
        ) : null}
      </main>

      {viewing ? (
        <TransactionDetails
          transaction={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setEditing(viewing);
            setViewing(null);
          }}
        />
      ) : null}

      {editing ? (
        <div className="modal-backdrop">
          <section
            aria-label="Edit transaction"
            aria-modal="true"
            className="modal-card edit-modal"
            ref={editingDialogRef}
            role="dialog"
            tabIndex={-1}
          >
            <TransactionForm
              key={editing.id}
              accounts={options.accounts}
              categories={options.categories}
              initialTransaction={editing}
              onCancel={() => setEditing(null)}
              onSubmit={handleUpdate}
            />
          </section>
        </div>
      ) : null}

      {deleting ? (
        <div className="modal-backdrop">
          <section
            aria-labelledby="delete-title"
            aria-modal="true"
            className="modal-card confirm-modal"
            ref={deletingDialogRef}
            role="alertdialog"
            tabIndex={-1}
          >
            <p className="eyebrow">Confirm deletion</p>
            <h2 id="delete-title">Delete “{deleting.description}”?</h2>
            <p>
              This removes the transaction permanently. This action cannot be
              undone.
            </p>
            {deleteError ? (
              <p className="form-error" role="alert">
                {deleteError}
              </p>
            ) : null}
            <div className="modal-actions">
              <button
                className="secondary-button"
                disabled={isDeleting}
                onClick={() => setDeleting(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="danger-button"
                disabled={isDeleting}
                onClick={() => void handleDelete()}
                type="button"
              >
                {isDeleting ? 'Deleting…' : 'Delete transaction'}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
