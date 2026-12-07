import {
  createAccountSchema,
  type Account,
  type AccountType,
} from '@savent/contracts';
import { useEffect, useState, type FormEvent } from 'react';

import {
  createAccount,
  fetchAccounts,
  setAccountArchived,
  updateAccount,
} from '../api/accounts';
import { ConfirmDialog } from './ConfirmDialog';
import { useNotifications } from './notification-context';

type AccountsProps = {
  reloadKey: number;
  onChanged: () => void;
};

const accountTypes: Array<{ value: AccountType; label: string }> = [
  { value: 'checking', label: 'Checking' },
  { value: 'savings', label: 'Savings' },
  { value: 'cash', label: 'Cash' },
  { value: 'credit', label: 'Credit card' },
  { value: 'investment', label: 'Investment' },
  { value: 'other', label: 'Other' },
];

function formatMoney(account: Account, value: string) {
  return Number(value).toLocaleString('en-AU', {
    style: 'currency',
    currency: account.currency,
  });
}

type AccountFormProps = {
  account: Account | null;
  onCancel: () => void;
  onSaved: (message: string) => void;
};

function AccountForm({ account, onCancel, onSaved }: AccountFormProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = createAccountSchema.safeParse({
      name: String(form.get('name') ?? ''),
      type: String(form.get('type') ?? 'checking'),
      currency: 'AUD',
      openingBalance: String(form.get('openingBalance') ?? '').trim(),
    });
    if (!input.success) {
      setError(input.error.issues[0].message);
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      if (account) await updateAccount(account.id, input.data);
      else await createAccount(input.data);
      onSaved(account ? 'Account updated.' : 'Account added.');
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'The account could not be saved.',
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="account-form" onSubmit={(event) => void submit(event)}>
      <div className="form-heading">
        <div>
          <p className="eyebrow">{account ? 'Edit account' : 'New account'}</p>
          <h2>{account ? account.name : 'Add an account'}</h2>
        </div>
      </div>
      <div className="form-grid">
        <label className="field field-wide">
          <span>Name</span>
          <input
            defaultValue={account?.name ?? ''}
            maxLength={80}
            name="name"
            required
          />
        </label>
        <label className="field">
          <span>Type</span>
          <select defaultValue={account?.type ?? 'checking'} name="type">
            {accountTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Currency</span>
          <input
            defaultValue={account?.currency ?? 'AUD'}
            name="currency"
            readOnly
          />
          <small>AUD only until currency conversion is available.</small>
        </label>
        <label className="field field-wide">
          <span>Opening balance</span>
          <input
            defaultValue={account?.openingBalance ?? '0.00'}
            inputMode="decimal"
            name="openingBalance"
            pattern="-?(0|[1-9][0-9]*)(\.[0-9]{1,2})?"
            required
          />
        </label>
      </div>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="form-actions">
        {account ? (
          <button
            className="secondary-button"
            disabled={isSaving}
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
        ) : null}
        <button className="primary-button" disabled={isSaving} type="submit">
          {isSaving ? 'Saving…' : account ? 'Save changes' : 'Add account'}
        </button>
      </div>
    </form>
  );
}

export function Accounts({ reloadKey, onChanged }: AccountsProps) {
  const { notify } = useNotifications();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [localReloadKey, setLocalReloadKey] = useState(0);
  const [pendingArchive, setPendingArchive] = useState<Account | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchAccounts(includeArchived, controller.signal)
      .then((nextAccounts) => {
        setAccounts(nextAccounts);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted)
          setError(
            caught instanceof Error
              ? caught.message
              : 'Could not load accounts.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [includeArchived, localReloadKey, reloadKey]);

  function changed(message?: string) {
    setEditing(null);
    setError(null);
    setIsLoading(true);
    setLocalReloadKey((current) => current + 1);
    onChanged();
    if (message) notify(message);
  }

  async function toggleArchived(account: Account) {
    const action = account.isArchived ? 'restore' : 'archive';
    setIsArchiving(true);
    setError(null);
    try {
      await setAccountArchived(account.id, !account.isArchived);
      setPendingArchive(null);
      changed(account.isArchived ? 'Account restored.' : 'Account archived.');
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : `Could not ${action} the account.`,
      );
    } finally {
      setIsArchiving(false);
    }
  }

  return (
    <section className="accounts-section" id="accounts">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Your money</p>
          <h1>Accounts</h1>
          <p>
            Track each balance and keep transaction history when an account
            closes.
          </p>
        </div>
        <label className="archive-toggle">
          <input
            checked={includeArchived}
            onChange={(event) => {
              setIsLoading(true);
              setIncludeArchived(event.target.checked);
            }}
            type="checkbox"
          />{' '}
          Show archived
        </label>
      </div>
      {error ? (
        <div className="load-error" role="alert">
          <strong>We couldn’t load your accounts.</strong>
          <span>{error}</span>
          <button
            className="secondary-button"
            onClick={() => {
              setError(null);
              setIsLoading(true);
              setLocalReloadKey((current) => current + 1);
            }}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : null}
      <div className="accounts-layout">
        <div className="account-list" aria-live="polite">
          {isLoading ? (
            <div className="loading-state">
              <span className="spinner" aria-hidden="true" />
              Loading accounts…
            </div>
          ) : accounts.length === 0 ? (
            <div className="compact-empty">
              No accounts match this view yet.
            </div>
          ) : (
            accounts.map((account) => (
              <article
                className={`account-card${account.isArchived ? ' archived' : ''}`}
                key={account.id}
              >
                <div className="account-card-top">
                  <span className="account-type">
                    {account.type.replace('_', ' ')}
                  </span>
                  {account.isArchived ? (
                    <span className="archived-label">Archived</span>
                  ) : null}
                </div>
                <h3>{account.name}</h3>
                <strong>{formatMoney(account, account.balance)}</strong>
                <small>
                  Opening balance {formatMoney(account, account.openingBalance)}
                </small>
                <div className="account-actions">
                  <button
                    className="secondary-button"
                    onClick={() => setEditing(account)}
                    type="button"
                  >
                    Edit
                  </button>
                  <button
                    className="secondary-button"
                    onClick={() => {
                      if (account.isArchived) void toggleArchived(account);
                      else setPendingArchive(account);
                    }}
                    type="button"
                  >
                    {account.isArchived ? 'Restore' : 'Archive'}
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
        <aside className="panel account-form-panel">
          <AccountForm
            key={editing?.id ?? 'new'}
            account={editing}
            onCancel={() => setEditing(null)}
            onSaved={changed}
          />
        </aside>
      </div>
      {pendingArchive ? (
        <ConfirmDialog
          body="Its transaction history and balances will be preserved, and you can restore it later."
          confirmLabel="Archive account"
          isBusy={isArchiving}
          onCancel={() => setPendingArchive(null)}
          onConfirm={() => void toggleArchived(pendingArchive)}
          title={`Archive ${pendingArchive.name}?`}
        />
      ) : null}
    </section>
  );
}
