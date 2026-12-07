// Maximum magnitude representable by the database's decimal(14, 2) columns.
export const maxStoredAmount = '999999999999.99';

export function isWithinStoredAmount(value: string) {
  return Math.abs(Number(value)) <= Number(maxStoredAmount);
}

export const storedAmountLimitMessage =
  'Amount cannot exceed $999,999,999,999.99';
