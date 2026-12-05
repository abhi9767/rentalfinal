import { X } from 'lucide-react';
import type { CustomerProfile } from '../utils/customers';
import { formatNPR, formatPhones, getCategoryLabel, getStatusMeta } from '../utils/format';

interface CustomerHistoryModalProps {
  open: boolean;
  customer: CustomerProfile | null;
  onClose: () => void;
}

export function CustomerHistoryModal({ open, customer, onClose }: CustomerHistoryModalProps) {
  if (!open || !customer) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-history-title"
    >
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden my-auto max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 id="customer-history-title" className="text-lg font-semibold text-slate-900">
                {customer.displayName}
              </h3>
              <span className="text-xs font-medium text-teal-700">
                {customer.isRepeat
                  ? `Repeat Customer · ${customer.totalRentals} trips`
                  : 'First-Time Customer · 1 trip'}
              </span>
            </div>
            <p className="mt-1 text-xs font-mono text-slate-600">
              {customer.phones.length > 0
                ? customer.phones.join(' · ')
                : 'No contact number on record'}
              {customer.branches.length > 0 && (
                <span className="font-sans text-slate-500">
                  {' '}
                  · Branches: {customer.branches.join(', ')}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 shrink-0"
            aria-label="Close customer history"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="px-5 py-3.5">
            <p className="text-xs text-slate-500">Total Rentals</p>
            <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
              {customer.totalRentals} {customer.totalRentals === 1 ? 'Trip' : 'Trips'}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              {customer.completedCount} completed · {customer.activeCount + customer.bookedCount}{' '}
              open
            </p>
          </div>

          <div className="px-5 py-3.5">
            <p className="text-xs text-slate-500">Total Days Rented</p>
            <p className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
              {customer.totalDays} days
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              {customer.vehiclesUsed.length} distinct{' '}
              {customer.vehiclesUsed.length === 1 ? 'vehicle' : 'vehicles'}
            </p>
          </div>

          <div className="px-5 py-3.5">
            <p className="text-xs text-slate-500">Total Paid</p>
            <p className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
              {formatNPR(customer.totalPaid)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              Advances: {formatNPR(customer.totalAdvance)}
            </p>
          </div>

          <div className="px-5 py-3.5">
            <p className="text-xs text-slate-500">Most Recent Activity</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
              {customer.lastVehicleName}
            </p>
            <p className="text-xs font-mono text-slate-500 tabular-nums">
              Start: {customer.lastRentalDateBs || '—'} BS
            </p>
          </div>
        </div>

        {/* Complete Rental History Table */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-6 py-3 bg-white border-b border-slate-100 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-900">
              Complete Rental &amp; Booking Log
            </h4>
            <span className="text-xs text-slate-500 tabular-nums">
              Showing all {customer.records.length} records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Vehicle &amp; Plate</th>
                  <th className="py-2.5 px-4">BS Dates</th>
                  <th className="py-2.5 px-4 text-right">Days</th>
                  <th className="py-2.5 px-4 text-right">Advance</th>
                  <th className="py-2.5 px-4 text-right">Paid</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Phones Used</th>
                  <th className="py-2.5 px-4">Branch &amp; Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {customer.records.map((rec) => {
                  const statusMeta = getStatusMeta(rec.status);
                  const recPhones = formatPhones(rec.phone1, rec.phone2, rec.phone3, rec.phone4);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 whitespace-nowrap">
                          {rec.vehicle_name}
                        </p>
                        <p className="text-xs font-mono text-slate-500 whitespace-nowrap">
                          {rec.vehicle_plate} · {getCategoryLabel(rec.vehicle_category)}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        <div>{rec.start_date_bs || '—'}</div>
                        <div className="text-slate-500">
                          → {rec.return_date_bs || rec.expected_return_date_bs || 'Open'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {rec.total_days}d
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatNPR(rec.advance_amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatNPR(rec.amount_paid)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold inline-flex items-center gap-1.5 ${statusMeta.textClass}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`}
                            aria-hidden="true"
                          />
                          <span>{statusMeta.label}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-600">
                        {recPhones.length > 0 ? recPhones.join(', ') : '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 min-w-[180px]">
                        {rec.rental_branch && (
                          <p className="font-medium text-slate-800">{rec.rental_branch}</p>
                        )}
                        <p className="text-slate-600">{rec.notes || 'No notes'}</p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
