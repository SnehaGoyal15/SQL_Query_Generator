import { format } from 'date-fns';

export function formatDate(value) {
  if (!value) {
    return 'Unknown date';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown date' : format(date, 'MMM d, yyyy h:mm a');
}

export function truncate(text, length = 120) {
  const value = String(text || '');
  if (value.length <= length) {
    return value;
  }

  return `${value.slice(0, length - 1)}...`;
}

export function formatOperationLabel(operation) {
  return String(operation || 'SELECT').toUpperCase();
}

