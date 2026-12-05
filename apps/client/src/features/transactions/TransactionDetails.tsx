import type { Transaction } from '@savent/contracts';

import { useDialogFocus } from '../../hooks/useDialogFocus';
import { formatTransactionCurrency } from './format-currency';

type Props = {
  transaction: Transaction;
  onClose: () => void;
  onEdit: () => void;
};

export function TransactionDetails({ transaction, onClose, onEdit }: Props) {
  const dialogRef = useDialogFocus(true, onClose);
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="details-title"
        aria-modal="true"
        className="modal-card details-modal"
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <div className="modal-heading">
          <div>
            <p className="eyebrow">Transaction details</p>
            <h2 id="details-title">{transaction.description}</h2>
          </div>
          <button
            aria-label="Close details"
            className="icon-button"
            onClick={() => onClose()}
            type="button"
          >
            ×
          </button>
        </div>
        <dl className="details-grid">
          <div>
            <dt>Type</dt>
            <dd>{transaction.type}</dd>
          </div>
          <div>
            <dt>Amount</dt>
            <dd>{formatTransactionCurrency(transaction.amount)}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>
              {new Date(transaction.transactionDate).toLocaleDateString(
                'en-AU',
              )}
            </dd>
          </div>
          <div>
            <dt>Account</dt>
            <dd>{transaction.account.name}</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{transaction.category?.name ?? 'Uncategorised'}</dd>
          </div>
          {transaction.destinationAccount ? (
            <div>
              <dt>Destination</dt>
              <dd>{transaction.destinationAccount.name}</dd>
            </div>
          ) : null}
          <div className="detail-wide">
            <dt>Notes</dt>
            <dd>{transaction.notes || 'No notes'}</dd>
          </div>
        </dl>
        <div className="modal-actions">
          <button
            className="secondary-button"
            onClick={() => onClose()}
            type="button"
          >
            Close
          </button>
          <button className="primary-button" onClick={onEdit} type="button">
            Edit transaction
          </button>
        </div>
      </section>
    </div>
  );
}
