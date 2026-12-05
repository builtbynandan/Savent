const audFormatter = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
});

export function formatTransactionCurrency(value: string) {
  return audFormatter.format(Number(value));
}
