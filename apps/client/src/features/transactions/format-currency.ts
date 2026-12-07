const audFormatter = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
});

export function formatTransactionCurrency(value: string | number) {
  const amount = Number(value);
  return audFormatter.format(amount === 0 ? 0 : amount);
}

export function formatTransactionTotal(
  value: string,
  kind: 'income' | 'expense',
) {
  const amount = Number(value);
  if (amount === 0) return formatTransactionCurrency(0);
  return kind === 'income'
    ? `+${formatTransactionCurrency(amount)}`
    : formatTransactionCurrency(-amount);
}
