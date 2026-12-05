import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { History, UserCheck, X } from 'lucide-react';
import type { Vehicle } from '../types';
import {
  findCustomerProfile,
  searchCustomerSuggestions,
  type CustomerProfile,
} from '../utils/customers';
import { addDaysBS, formatNPR, getDefaultStartBS } from '../utils/format';

interface RentBookModalProps {
  open: boolean;
  vehicle: Vehicle | null;
  initialAction?: 'rented' | 'booked';
  customerProfiles: CustomerProfile[];
  onInspectCustomer: (customer: CustomerProfile) => void;
  onClose: () => void;
  onSubmit: (payload: {
    vehicle_id: string;
    history_id?: string;
    action_type: 'rented' | 'booked';
    customer_name: string;
    phone1: string;
    phone2: string;
    phone3: string;
    phone4: string;
    start_date_bs: string;
    expected_return_date_bs: string;
    total_days: number;
    advance_amount: number;
    rental_branch: string;
    notes: string;
  }) => Promise<void>;
}

const BRANCHES = [
  'Bharatpur-10, Balmandir Road (Nearby Aroma College)',
  'Gaindakot-4, Congress Chowk, Nawalpur (Bigmart Aagadi)',
];

export function RentBookModal({
  open,
  vehicle,
  initialAction = 'rented',
  customerProfiles,
  onInspectCustomer,
  onClose,
  onSubmit,
}: RentBookModalProps) {
  const [actionType, setActionType] = useState<'rented' | 'booked'>('rented');
  const [customerName, setCustomerName] = useState('');
  const [phone1, setPhone1] = useState('');
  const [phone2, setPhone2] = useState('');
  const [phone3, setPhone3] = useState('');
  const [phone4, setPhone4] = useState('');
  const [startDateBs, setStartDateBs] = useState(getDefaultStartBS());
  const [totalDays, setTotalDays] = useState('1');
  const [expectedReturnDateBs, setExpectedReturnDateBs] = useState(
    addDaysBS(getDefaultStartBS(), 1)
  );
  const [advanceAmount, setAdvanceAmount] = useState('0');
  const [rentalBranch, setRentalBranch] = useState(BRANCHES[0]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    if (open && vehicle) {
      const existing = vehicle.current_rental;
      if (existing) {
        setActionType(initialAction);
        setCustomerName(existing.customer_name || '');
        setPhone1(existing.phone1 || '');
        setPhone2(existing.phone2 || '');
        setPhone3(existing.phone3 || '');
        setPhone4(existing.phone4 || '');
        setStartDateBs(existing.start_date_bs || getDefaultStartBS());
        setTotalDays(String(existing.total_days || 1));
        setExpectedReturnDateBs(
          existing.expected_return_date_bs ||
            addDaysBS(existing.start_date_bs || getDefaultStartBS(), existing.total_days || 1)
        );
        setAdvanceAmount(String(existing.advance_amount || 0));
        setRentalBranch(existing.rental_branch || BRANCHES[0]);
        setNotes(existing.notes || '');
      } else {
        const start = getDefaultStartBS();
        setActionType(initialAction);
        setCustomerName('');
        setPhone1('');
        setPhone2('');
        setPhone3('');
        setPhone4('');
        setStartDateBs(start);
        setTotalDays('1');
        setExpectedReturnDateBs(addDaysBS(start, 1));
        setAdvanceAmount('0');
        setRentalBranch(BRANCHES[0]);
        setNotes('');
      }
      setError('');
      setShowSuggestions(false);
    }
  }, [open, vehicle, initialAction]);

  const matchedCustomer = useMemo(
    () =>
      findCustomerProfile(customerProfiles, {
        name: customerName,
        phone: phone1 || phone2 || phone3 || phone4,
      }),
    [customerProfiles, customerName, phone1, phone2, phone3, phone4]
  );

  const suggestions = useMemo(
    () =>
      showSuggestions
        ? searchCustomerSuggestions(customerProfiles, customerName, phone1)
        : [],
    [customerProfiles, customerName, phone1, showSuggestions]
  );

  if (!open || !vehicle) return null;

  const parsedDays = Math.max(1, parseInt(totalDays, 10) || 1);
  const estimatedTotal = parsedDays * (vehicle.rate_per_day || 0);

  function applyCustomerProfile(profile: CustomerProfile) {
    setCustomerName(profile.displayName);
    setPhone1(profile.phones[0] || '');
    setPhone2(profile.phones[1] || '');
    setPhone3(profile.phones[2] || '');
    setPhone4(profile.phones[3] || '');
    if (profile.branches[0] && BRANCHES.includes(profile.branches[0])) {
      setRentalBranch(profile.branches[0]);
    }
    setShowSuggestions(false);
  }

  function handleDaysChange(nextDays: string) {
    setTotalDays(nextDays);
    const num = Math.max(1, parseInt(nextDays, 10) || 1);
    setExpectedReturnDateBs(addDaysBS(startDateBs, num));
  }

  function handleStartChange(nextStart: string) {
    setStartDateBs(nextStart);
    setExpectedReturnDateBs(addDaysBS(nextStart, parsedDays));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!vehicle) return;
    if (!customerName.trim()) {
      setError('Customer full name is required.');
      return;
    }
    if (!phone1.trim()) {
      setError('Primary contact number is required.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSubmit({
        vehicle_id: vehicle.id,
        history_id: vehicle.current_rental?.history_id,
        action_type: actionType,
        customer_name: customerName.trim(),
        phone1: phone1.trim(),
        phone2: phone2.trim(),
        phone3: phone3.trim(),
        phone4: phone4.trim(),
        start_date_bs: startDateBs.trim(),
        expected_return_date_bs: expectedReturnDateBs.trim(),
        total_days: parsedDays,
        advance_amount: Math.max(0, Number(advanceAmount) || 0),
        rental_branch: rentalBranch.trim(),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save dispatch');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rent-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h3 id="rent-modal-title" className="text-base font-semibold text-slate-900">
              {vehicle.current_rental ? 'Update Dispatch / Confirm Pickup' : 'New Vehicle Dispatch'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              <span>{vehicle.name}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-mono">{vehicle.plate_number}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="tabular-nums">{formatNPR(vehicle.rate_per_day)}/day</span>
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

          {/* Action Type Segmented Control */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <span className="text-sm font-medium text-slate-700">Dispatch Mode</span>
            <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setActionType('rented')}
                className={`min-h-[36px] px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  actionType === 'rented'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rent Out Now
              </button>
              <button
                type="button"
                onClick={() => setActionType('booked')}
                className={`min-h-[36px] px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  actionType === 'booked'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Advance Booking
              </button>
            </div>
          </div>

          {/* Customer & Branch */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative">
              <label
                htmlFor="rb-customer"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Customer Full Name
              </label>
              <input
                id="rb-customer"
                type="text"
                value={customerName}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Type name to search repeat customers..."
                required
                autoComplete="off"
                className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />

              {/* Live Repeat Customer Autocomplete Dropdown */}
              {suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-20 bg-white border border-slate-200 rounded-md shadow-md divide-y divide-slate-100 max-h-52 overflow-y-auto">
                  {suggestions.map((sug) => (
                    <div
                      key={sug.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50"
                    >
                      <button
                        type="button"
                        onClick={() => applyCustomerProfile(sug)}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {sug.displayName}
                        </p>
                        <p className="text-xs font-mono text-slate-500 truncate">
                          {sug.primaryPhone || 'No phone'} · {sug.totalRentals}{' '}
                          {sug.totalRentals === 1 ? 'trip' : 'trips'} · {formatNPR(sug.totalPaid)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectCustomer(sug)}
                        className="px-2 py-1 text-xs font-medium text-teal-700 hover:text-teal-900 underline underline-offset-2 shrink-0"
                      >
                        History
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="rb-branch"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Pickup Branch
              </label>
              <select
                id="rb-branch"
                value={rentalBranch}
                onChange={(e) => setRentalBranch(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              >
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Repeat Customer Match Banner */}
          {matchedCustomer && (
            <div className="px-4 py-3 bg-teal-50/70 border border-teal-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-900">
                  <UserCheck className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>
                    Returning Customer Recognized: {matchedCustomer.displayName} (
                    {matchedCustomer.totalRentals}{' '}
                    {matchedCustomer.totalRentals === 1 ? 'previous record' : 'records'})
                  </span>
                </div>
                <p className="text-xs text-teal-800 tabular-nums">
                  {matchedCustomer.totalDays} total days · {formatNPR(matchedCustomer.totalPaid)}{' '}
                  paid · Last: {matchedCustomer.lastVehicleName} ({matchedCustomer.lastRentalDateBs} BS)
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => applyCustomerProfile(matchedCustomer)}
                  className="min-h-[34px] px-3 py-1 text-xs font-medium text-teal-800 bg-white border border-teal-300 hover:bg-teal-50 rounded-md transition-colors whitespace-nowrap"
                >
                  Fill Contact Info
                </button>
                <button
                  type="button"
                  onClick={() => onInspectCustomer(matchedCustomer)}
                  className="min-h-[34px] px-3 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>See Everything</span>
                </button>
              </div>
            </div>
          )}

          {/* 4 Customer Phone Numbers */}
          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5">
              Customer &amp; Alternate Contact Numbers
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="tel"
                value={phone1}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setPhone1(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Primary Phone (Required)"
                aria-label="Primary Phone"
                required
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
              <input
                type="tel"
                value={phone2}
                onChange={(e) => setPhone2(e.target.value)}
                placeholder="Phone 2 (Alternate)"
                aria-label="Phone 2"
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
              <input
                type="tel"
                value={phone3}
                onChange={(e) => setPhone3(e.target.value)}
                placeholder="Phone 3 (Guardian / Friend)"
                aria-label="Phone 3"
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
              <input
                type="tel"
                value={phone4}
                onChange={(e) => setPhone4(e.target.value)}
                placeholder="Phone 4 (Reference)"
                aria-label="Phone 4"
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {/* BS Dates & Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1 border-t border-slate-100">
            <div>
              <label htmlFor="rb-start" className="block text-sm font-medium text-slate-700 mb-1.5">
                Start Date (BS)
              </label>
              <input
                id="rb-start"
                type="text"
                value={startDateBs}
                onChange={(e) => handleStartChange(e.target.value)}
                placeholder="YYYY-MM-DD"
                required
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label htmlFor="rb-days" className="block text-sm font-medium text-slate-700 mb-1.5">
                Total Days
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="rb-days"
                  type="number"
                  min="1"
                  value={totalDays}
                  onChange={(e) => handleDaysChange(e.target.value)}
                  required
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
                />
                {[1, 3, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDaysChange(String(d))}
                    className="min-h-[40px] px-2.5 text-xs font-mono text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors shrink-0"
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="rb-return" className="block text-sm font-medium text-slate-700 mb-1.5">
                Expected Return (BS)
              </label>
              <input
                id="rb-return"
                type="text"
                value={expectedReturnDateBs}
                onChange={(e) => setExpectedReturnDateBs(e.target.value)}
                placeholder="YYYY-MM-DD"
                required
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {/* Financials & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="rb-advance"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Advance Paid (NPR)
              </label>
              <input
                id="rb-advance"
                type="number"
                min="0"
                step="100"
                value={advanceAmount}
                onChange={(e) => setAdvanceAmount(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                Estimated Total:{' '}
                <span className="font-semibold text-slate-800">{formatNPR(estimatedTotal)}</span>
              </p>
            </div>

            <div>
              <label htmlFor="rb-notes" className="block text-sm font-medium text-slate-700 mb-1.5">
                Documents &amp; Trip Notes
              </label>
              <input
                id="rb-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Citizenship / License held, destination"
                className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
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
              {saving
                ? 'Saving...'
                : actionType === 'booked'
                ? 'Save Booking'
                : 'Confirm Dispatch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
