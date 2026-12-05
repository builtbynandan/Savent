import {
  transactionSortSchema,
  transactionTypeSchema,
  type TransactionOptionsResponse,
  type TransactionQuery,
} from '@savent/contracts';
import type { FormEvent } from 'react';

export type Filters = Pick<
  TransactionQuery,
  | 'search'
  | 'type'
  | 'accountId'
  | 'categoryId'
  | 'dateFrom'
  | 'dateTo'
  | 'sort'
>;

type Props = {
  draftFilters: Filters;
  options: TransactionOptionsResponse['data'];
  onChange: (next: (current: Filters) => Filters) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClear: () => void;
};

export function TransactionFilters({
  draftFilters,
  options,
  onChange,
  onSubmit,
  onClear,
}: Props) {
  return (
    <form
      className="filter-panel"
      onSubmit={onSubmit}
      aria-label="Transaction filters"
    >
      <label className="filter-search">
        <span>Search</span>
        <input
          placeholder="Description or notes"
          value={draftFilters.search}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              search: event.target.value,
            }))
          }
        />
      </label>
      <label>
        <span>Type</span>
        <select
          value={draftFilters.type ?? ''}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              type: transactionTypeSchema.safeParse(event.target.value).data,
            }))
          }
        >
          <option value="">All types</option>
          <option value="expense">Expenses</option>
          <option value="income">Income</option>
          <option value="transfer">Transfers</option>
        </select>
      </label>
      <label>
        <span>Account</span>
        <select
          value={draftFilters.accountId ?? ''}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              accountId: event.target.value || undefined,
            }))
          }
        >
          <option value="">All accounts</option>
          {options.accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Category</span>
        <select
          value={draftFilters.categoryId ?? ''}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              categoryId: event.target.value || undefined,
            }))
          }
        >
          <option value="">All categories</option>
          {options.categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>From</span>
        <input
          type="date"
          value={draftFilters.dateFrom ?? ''}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              dateFrom: event.target.value || undefined,
            }))
          }
        />
      </label>
      <label>
        <span>To</span>
        <input
          type="date"
          value={draftFilters.dateTo ?? ''}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              dateTo: event.target.value || undefined,
            }))
          }
        />
      </label>
      <label>
        <span>Sort</span>
        <select
          value={draftFilters.sort}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              sort: transactionSortSchema.parse(event.target.value),
            }))
          }
        >
          <option value="date_desc">Newest first</option>
          <option value="date_asc">Oldest first</option>
          <option value="amount_desc">Highest amount</option>
          <option value="amount_asc">Lowest amount</option>
        </select>
      </label>
      <div className="filter-actions">
        <button className="secondary-button" onClick={onClear} type="button">
          Clear
        </button>
        <button className="primary-button" type="submit">
          Apply filters
        </button>
      </div>
    </form>
  );
}
