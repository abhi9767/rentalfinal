import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Upload, X } from 'lucide-react';
import type { Vehicle, VehicleCategory } from '../types';
import { compressImageForSync } from '../services/firestoreRentalService';
import { VehicleImage } from './VehicleImage';

interface VehicleFormModalProps {
  open: boolean;
  vehicle: Vehicle | null;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    name: string;
    category: VehicleCategory;
    plate_number: string;
    rate_per_day: number;
    photo: string;
  }) => Promise<void>;
}

export function VehicleFormModal({
  open,
  vehicle,
  onClose,
  onSave,
}: VehicleFormModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<VehicleCategory>('bike');
  const [plateNumber, setPlateNumber] = useState('');
  const [ratePerDay, setRatePerDay] = useState('1500');
  const [photo, setPhoto] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (vehicle) {
        setName(vehicle.name);
        setCategory(vehicle.category);
        setPlateNumber(vehicle.plate_number);
        setRatePerDay(String(vehicle.rate_per_day));
        setPhoto(vehicle.photo || '');
      } else {
        setName('');
        setCategory('bike');
        setPlateNumber('');
        setRatePerDay('1500');
        setPhoto('');
      }
      setError('');
    }
  }, [open, vehicle]);

  if (!open) return null;

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError('');
    try {
      const compressedDataUrl = await compressImageForSync(file);
      setPhoto(compressedDataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process photo');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !plateNumber.trim()) {
      setError('Vehicle model name and plate number are required.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        id: vehicle?.id,
        name: name.trim(),
        category,
        plate_number: plateNumber.trim().toUpperCase(),
        rate_per_day: Math.max(0, Number(ratePerDay) || 0),
        photo: photo.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save vehicle');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 id="vehicle-modal-title" className="text-base font-semibold text-slate-900">
            {vehicle ? 'Edit Vehicle Details' : 'Add Fleet Vehicle'}
          </h3>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="v-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Vehicle Model Name
              </label>
              <input
                id="v-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Royal Enfield Classic 350"
                required
                className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="v-category"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Category
              </label>
              <select
                id="v-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as VehicleCategory)}
                className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              >
                <option value="bike">Bike</option>
                <option value="scooty">Scooty</option>
                <option value="car">Car</option>
              </select>
            </div>

            <div>
              <label htmlFor="v-rate" className="block text-sm font-medium text-slate-700 mb-1.5">
                Daily Rate (NPR)
              </label>
              <input
                id="v-rate"
                type="number"
                min="0"
                step="50"
                value={ratePerDay}
                onChange={(e) => setRatePerDay(e.target.value)}
                required
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="v-plate" className="block text-sm font-medium text-slate-700 mb-1.5">
                Number Plate
              </label>
              <input
                id="v-plate"
                type="text"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                placeholder="e.g. BA 03 PA 9901"
                required
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono uppercase text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block text-sm font-medium text-slate-700 mb-1.5">
                Vehicle Photograph
              </span>
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <VehicleImage
                  src={photo}
                  alt={name || 'Vehicle preview'}
                  category={category}
                  className="w-full sm:w-36 h-24 rounded-md border border-slate-200 shrink-0"
                />
                <div className="flex-1 w-full space-y-2.5">
                  <label className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 text-slate-500" />
                    <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      disabled={uploading}
                      className="sr-only"
                    />
                  </label>
                  <input
                    type="text"
                    value={photo}
                    onChange={(e) => setPhoto(e.target.value)}
                    placeholder="Or paste local photo path"
                    aria-label="Vehicle photo path"
                    className="w-full min-h-[38px] px-3 py-1.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>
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
              disabled={saving || uploading}
              className="min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {saving ? 'Saving...' : vehicle ? 'Save Changes' : 'Add Vehicle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
