import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Vehicle } from '../types';
import { addDaysBS, formatNPR, formatPhones } from '../utils/format';

interface ReturnModalProps {
  open: boolean;
  vehicle: Vehicle | null;
  onClose: () => void;
  onSubmit: (payload: {
    vehicle_id: string;
    return_date_bs: string;
    total_days: number;
    amount_paid: number;
    notes: string;
  }) => Promise<void>;
}

export function ReturnModal({ open, vehicle, onClose, onSubmit }: ReturnModalProps) {
  const [returnDateBs, setReturnDateBs] = useState('');
  const [totalDays, setTotalDays] = useState('1');
  const [amountPaid, setAmountPaid] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && vehicle) {
      const cr = vehicle.current_rental;
      const days = Math.max(1, Number(cr?.total_days) || 1);
      const estimatedFull = days * (vehicle.rate_per_day || 0);
      setReturnDateBs(
        cr?.expected_return_date_bs || addDaysBS(cr?.start_date_bs || '2083-08-21', days)
      );
      setTotalDays(String(days));
      setAmountPaid(String(Math.max(estimatedFull, Number(cr?.advance_amount) || 0)));
      setNotes(cr?.notes || '');
      setError('');
    }
  }, [open, vehicle]);

  if (!open || !vehicle) return null;

  const cr = vehicle.current_rental;
  const parsedDays = Math.max(1, parseInt(totalDays, 10) || 1);
  const calculatedBill = parsedDays * (vehicle.rate_per_day || 0);
  const advancePaid = Number(cr?.advance_amount) || 0;
  const remainingDue = Math.max(0, calculatedBill - advancePaid);
  const phones = cr ? formatPhones(cr.phone1, cr.phone2, cr.phone3, cr.phone4) : [];

  function handleDaysUpdate(val: string) {
    setTotalDays(val);
    const num = Math.max(1, parseInt(val, 10) || 1);
    if (cr?.start_date_bs) {
      setReturnDateBs(addDaysBS(cr.start_date_bs, num));
    }
    setAmountPaid(String(num * (vehicle?.rate_per_day || 0)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!vehicle) return;

    setSaving(true);
    setError('');
    try {
      await onSubmit({
        vehicle_id: vehicle.id,
        return_date_bs: returnDateBs.trim(),
        total_days: parsedDays,
        amount_paid: Math.max(0, Number(amountPaid) || 0),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process return');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="return-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h3 id="return-modal-title" className="text-base font-semibold text-slate-900">
              Complete Vehicle Return
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              <span>{vehicle.name}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-mono">{vehicle.plate_number}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="px-3.5 py-2.5 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-md">
              {error}
            </div>
          )}

          {cr && (
            <div className="py-3 px-4 bg-slate-50 border border-slate-200 rounded-md space-y-1.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-900">{cr.customer_name}</span>
                <span className="text-xs font-mono text-slate-500">
                  Start: {cr.start_date_bs || 'N/A'} BS
                </span>
              </div>
              {phones.length > 0 && (
                <p className="text-xs font-mono text-slate-600">{phones.join(' · ')}</p>
              )}
              <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 text-xs text-slate-600 tabular-nums">
                <span>Advance Paid: {formatNPR(advancePaid)}</span>
                <span>Rate: {formatNPR(vehicle.rate_per_day)}/day</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ret-date" className="block text-sm font-medium text-slate-700 mb-1.5">
                Actual Return Date (BS)
              </label>
              <input
                id="ret-date"
                type="text"
                value={returnDateBs}
                onChange={(e) => setReturnDateBs(e.target.value)}
                placeholder="YYYY-MM-DD"
                required
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label htmlFor="ret-days" className="block text-sm font-medium text-slate-700 mb-1.5">
                Final Rental Days
              </label>
              <input
                id="ret-days"
                type="number"
                min="1"
                value={totalDays}
                onChange={(e) => handleDaysUpdate(e.target.value)}
                required
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="ret-paid" className="text-sm font-medium text-slate-700">
                Total Amount Collected (NPR)
              </label>
              <button
                type="button"
                onClick={() => setAmountPaid(String(calculatedBill))}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 underline underline-offset-2"
              >
                Set to Full Bill ({formatNPR(calculatedBill)})
              </button>
            </div>
            <input
              id="ret-paid"
              type="number"
              min="0"
              step="50"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              required
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              Calculated Rental: {formatNPR(calculatedBill)} · Remaining Balance After Advance:{' '}
              <span className="font-semibold text-slate-800">{formatNPR(remainingDue)}</span>
            </p>
          </div>

          <div>
            <label htmlFor="ret-notes" className="block text-sm font-medium text-slate-700 mb-1.5">
              Inspection &amp; Return Notes
            </label>
            <textarea
              id="ret-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Fuel level, condition on return, deposit returned..."
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {saving ? 'Completing...' : 'Complete Return'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
