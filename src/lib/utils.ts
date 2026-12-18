import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { v4 as uuidv4 } from 'uuid';
import { format, formatDistanceToNow } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(): string {
  return uuidv4();
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateStr: string): string {
  try {
    return format(new Date(dateStr), 'MMM dd, yyyy');
  } catch {
    return dateStr;
  }
}

export function formatDateTime(dateStr: string): string {
  try {
    return format(new Date(dateStr), 'MMM dd, yyyy hh:mm a');
  } catch {
    return dateStr;
  }
}

export function formatRelativeTime(dateStr: string): string {
  try {
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
  } catch {
    return dateStr;
  }
}

// Brand Organization Colors
export const ORG_COLORS: Record<string, string> = {
  HAIR: '#5A1A2E',
  SHOE: '#D4622B',
  CLOTHING: '#A8556B',
};

export const CONSOLIDATED_COLOR = '#8C6B5D';

export const CHART_COLORS = ['#5A1A2E', '#D4622B', '#A8556B', '#E8A06F', '#8C6B5D'];

export function getStatusColor(status: string): string {
  switch (status) {
    case 'active':
    case 'completed':
      return 'text-[#4F7A5A] bg-[#4F7A5A]/10 border-[#4F7A5A]/30';
    case 'inactive':
    case 'cancelled':
      return 'text-[#6B5A5F] bg-[#6B5A5F]/10 border-[#6B5A5F]/30';
    case 'locked':
    case 'refunded':
      return 'text-[#B3382C] bg-[#B3382C]/10 border-[#B3382C]/30';
    case 'pending':
      return 'text-[#C98A1B] bg-[#C98A1B]/10 border-[#C98A1B]/30';
    default:
      return 'text-[#6B5A5F] bg-[#6B5A5F]/10 border-[#6B5A5F]/30';
  }
}

export function calculateMargin(price: number, cost: number): number {
  if (price === 0) return 0;
  return Math.round(((price - cost) / price) * 100 * 10) / 10;
}

export function exportToCSV(data: Record<string, unknown>[], filename: string): void {
  if (typeof window === 'undefined' || data.length === 0) return;
  const headers = Object.keys(data[0]);
  const csvRows = [
    headers.join(','),
    ...data.map((row) =>
      headers
        .map((h) => {
          const val = row[h];
          const str = val === null || val === undefined ? '' : String(val);
          return str.includes(',') || str.includes('"') || str.includes('\n')
            ? `"${str.replace(/"/g, '""')}"`
            : str;
        })
        .join(',')
    ),
  ];
  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportToJSON(data: unknown, filename: string): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function searchFilter<T>(items: T[], query: string, fields: (keyof T)[]): T[] {
  if (!query.trim()) return items;
  const lower = query.toLowerCase();
  return items.filter((item) =>
    fields.some((field) => {
      const val = item[field];
      return typeof val === 'string' && val.toLowerCase().includes(lower);
    })
  );
}

export function generateReferenceNo(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = 'TXN-';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}
