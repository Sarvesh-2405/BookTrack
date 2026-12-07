export const LANGUAGE_OPTIONS = [
  'English',
  'Hindi',
  'Marathi',
  'Gujarati',
  'Odia',
  'Tamil',
  'Telugu',
  'Bengali',
  'Kannada',
  'Sanskrit',
  'Malayalam',
  'Punjabi',
  'Other',
];

export const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CARD', label: 'Card' },
  { value: 'OTHER', label: 'Other' },
];

export function formatCurrency(amount, currency = 'INR') {
  const numeric = Number(amount) || 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    }).format(numeric);
  } catch {
    return `₹${numeric.toFixed(2)}`;
  }
}

export function formatDateTime(value) {
  if (!value) return '-';
  const dt = new Date(value);
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateShort(value) {
  if (!value) return '-';
  const dt = new Date(value);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeShort(value) {
  if (!value) return '-';
  const dt = new Date(value);
  return dt.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function getBookCoverUrl(coverImage) {
  if (!coverImage) return null;
  if (coverImage.startsWith('http://') || coverImage.startsWith('https://')) {
    return coverImage;
  }
  return API_ORIGIN ? `${API_ORIGIN}${coverImage}` : coverImage;
}
