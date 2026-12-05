import type { HistoryStatus, RentalHistory, VehicleCategory, VehicleStatus } from '../types';
import { getBSMonthDays, getCurrentNepaliDateTime } from './nepaliDate';

export function formatNPR(amount: number | undefined | null): string {
  const num = Number(amount) || 0;
  return `Rs. ${num.toLocaleString('en-NP')}`;
}

export function getCategoryLabel(cat: VehicleCategory | string): string {
  switch (cat) {
    case 'bike':
      return 'Bike';
    case 'scooty':
      return 'Scooty';
    case 'car':
      return 'Car';
    default:
      return 'Vehicle';
  }
}

export function getStatusMeta(status: VehicleStatus | HistoryStatus): {
  label: string;
  textClass: string;
  dotClass: string;
} {
  switch (status) {
    case 'available':
      return {
        label: 'Available',
        textClass: 'text-emerald-700',
        dotClass: 'bg-emerald-600',
      };
    case 'rented':
      return {
        label: 'Rented Out',
        textClass: 'text-rose-700',
        dotClass: 'bg-rose-600',
      };
    case 'booked':
      return {
        label: 'Booked',
        textClass: 'text-amber-700',
        dotClass: 'bg-amber-600',
      };
    case 'completed':
      return {
        label: 'Completed',
        textClass: 'text-slate-600',
        dotClass: 'bg-slate-400',
      };
    default:
      return {
        label: String(status),
        textClass: 'text-slate-700',
        dotClass: 'bg-slate-400',
      };
  }
}

export function formatPhones(
  phone1?: string,
  phone2?: string,
  phone3?: string,
  phone4?: string
): string[] {
  return [phone1, phone2, phone3, phone4]
    .map((p) => (p || '').trim())
    .filter((p) => p.length > 0);
}

/**
 * Accurate BS date arithmetic helper for YYYY-MM-DD using Nepal BS month lengths
 */
export function addDaysBS(startBs: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startBs.trim());
  if (!match) return startBs;
  let year = parseInt(match[1], 10);
  let month = parseInt(match[2], 10);
  let day = parseInt(match[3], 10) + Math.max(0, days);

  while (day > getBSMonthDays(year, month - 1)) {
    day -= getBSMonthDays(year, month - 1);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function getDefaultStartBS(): string {
  return getCurrentNepaliDateTime().formattedIso;
}

export function exportHistoryToCsv(records: RentalHistory[]) {
  const headers = [
    'Record ID',
    'Status',
    'Vehicle Name',
    'Plate Number',
    'Category',
    'Customer Name',
    'Phone 1',
    'Phone 2',
    'Phone 3',
    'Phone 4',
    'Start Date (BS)',
    'Expected Return (BS)',
    'Actual Return (BS)',
    'Total Days',
    'Advance Paid (NPR)',
    'Amount Paid (NPR)',
    'Branch',
    'Notes',
  ];

  const escape = (val: unknown) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = records.map((r) =>
    [
      r.id,
      r.status,
      r.vehicle_name,
      r.vehicle_plate,
      r.vehicle_category,
      r.customer_name,
      r.phone1,
      r.phone2,
      r.phone3,
      r.phone4,
      r.start_date_bs,
      r.expected_return_date_bs,
      r.return_date_bs,
      r.total_days,
      r.advance_amount,
      r.amount_paid,
      r.rental_branch || '',
      r.notes,
    ]
      .map(escape)
      .join(',')
  );

  const csv = [headers.map(escape).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bharatpur_rental_ledger_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
