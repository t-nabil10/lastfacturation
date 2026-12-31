import type { CurrencySettings, GeneralPreferences } from '../types';

export const DEFAULT_CURRENCY: CurrencySettings = {
  code: 'MAD',
  symbol: 'DH',
  label: 'Dirham marocain (DH)',
  position: 'suffix',
  decimals: 2,
};

export function formatCurrency(
  amount: number,
  currency: CurrencySettings = DEFAULT_CURRENCY,
  numberFormat: GeneralPreferences['numberFormat'] = 'fr-MA'
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formattedNumber =
    numberFormat === 'space-dot'
      ? new Intl.NumberFormat('en-US', {
          minimumFractionDigits: currency.decimals,
          maximumFractionDigits: currency.decimals,
        })
          .format(safeAmount)
          .replace(/,/g, ' ')
      : new Intl.NumberFormat('fr-FR', {
          minimumFractionDigits: currency.decimals,
          maximumFractionDigits: currency.decimals,
        })
          .format(safeAmount)
          .replace(/\u202f|\u00a0/g, ' ');

  return currency.position === 'prefix'
    ? `${currency.symbol} ${formattedNumber}`
    : `${formattedNumber} ${currency.symbol}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('fr-FR')
    .format(Number.isFinite(value) ? value : 0)
    .replace(/\u202f|\u00a0/g, ' ');
}

export function formatDate(
  isoDate: string,
  format: GeneralPreferences['dateFormat'] = 'DD/MM/YYYY'
): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();

  return format === 'YYYY-MM-DD' ? `${year}-${month}-${day}` : `${day}/${month}/${year}`;
}

export function getInitials(name: string): string {
  const cleaned = name.replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, ' ');
  const parts = cleaned
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'FP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
