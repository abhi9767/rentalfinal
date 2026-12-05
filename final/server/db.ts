import fs from 'node:fs';
import path from 'node:path';
import type {
  ActiveRental,
  RentalAppState,
  RentalHistory,
  Vehicle,
  VehicleCategory,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface DatabaseSchema {
  vehicles: Vehicle[];
  history: RentalHistory[];
}

const initialData: DatabaseSchema = {
  vehicles: [
    {
      id: 'v_1',
      name: 'Royal Enfield Classic 350',
      category: 'bike',
      plate_number: 'BA 03 PA 9901',
      photo: '/src/assets/images/vehicle_royal_enfield_1796440052407.jpg',
      rate_per_day: 2500,
      status: 'rented',
      current_rental: {
        history_id: 'hist_active_v1',
        customer_name: 'Bikash Thapa',
        phone1: '9845012345',
        phone2: '9801234567',
        phone3: '',
        phone4: '',
        start_date_bs: '2083-08-04',
        expected_return_date_bs: '2083-08-09',
        total_days: 5,
        status: 'rented',
        advance_amount: 5000,
        rental_branch: 'Bharatpur-10, Balmandir Road (Nearby Aroma College)',
        notes: 'Deposit license submitted',
      },
      created_at: new Date().toISOString(),
    },
    {
      id: 'v_2',
      name: 'TVS Ntorq 125 Race Edition',
      category: 'scooty',
      plate_number: 'BA 03 PA 4521',
      photo: '/src/assets/images/vehicle_tvs_ntorq_1796440053203.jpg',
      rate_per_day: 1200,
      status: 'available',
      current_rental: null,
      created_at: new Date().toISOString(),
    },
    {
      id: 'v_3',
      name: 'Yamaha MT-15 V2',
      category: 'bike',
      plate_number: 'NA 48 PA 1290',
      photo: '/src/assets/images/vehicle_yamaha_mt15_1796440053335.jpg',
      rate_per_day: 2200,
      status: 'booked',
      current_rental: {
        history_id: 'hist_active_v3',
        customer_name: 'Suman Shrestha',
        phone1: '9855023456',
        phone2: '9812345678',
        phone3: '9845678901',
        phone4: '',
        start_date_bs: '2083-08-10',
        expected_return_date_bs: '2083-08-13',
        total_days: 3,
        status: 'booked',
        advance_amount: 2000,
        rental_branch: 'Gaindakot-4, Congress Chowk, Nawalpur (Bigmart Aagadi)',
        notes: 'Booked for Sauraha trip',
      },
      created_at: new Date().toISOString(),
    },
    {
      id: 'v_4',
      name: 'Honda Dio 110',
      category: 'scooty',
      plate_number: 'BA 02 PA 7890',
      photo: '/src/assets/images/vehicle_honda_dio_1796440053467.jpg',
      rate_per_day: 1000,
      status: 'available',
      current_rental: null,
      created_at: new Date().toISOString(),
    },
    {
      id: 'v_5',
      name: 'Hyundai Creta SX',
      category: 'car',
      plate_number: 'BA 02 CHA 3312',
      photo: '/src/assets/images/vehicle_hyundai_creta_1796440053720.jpg',
      rate_per_day: 6500,
      status: 'rented',
      current_rental: {
        history_id: 'hist_active_v5',
        customer_name: 'Ramesh Adhikari',
        phone1: '9855011223',
        phone2: '9845099887',
        phone3: '',
        phone4: '',
        start_date_bs: '2083-08-05',
        expected_return_date_bs: '2083-08-08',
        total_days: 3,
        status: 'rented',
        advance_amount: 10000,
        rental_branch: 'Gaindakot-4, Congress Chowk, Nawalpur (Bigmart Aagadi)',
        notes: 'Self drive Bharatpur to Pokhara',
      },
      created_at: new Date().toISOString(),
    },
    {
      id: 'v_6',
      name: 'Maruti Suzuki Swift ZXi',
      category: 'car',
      plate_number: 'BA 03 CHA 8721',
      photo: '/src/assets/images/vehicle_suzuki_swift_1796440053662.jpg',
      rate_per_day: 4500,
      status: 'available',
      current_rental: null,
      created_at: new Date().toISOString(),
    },
  ],
  history: [
    {
      id: 'hist_active_v5',
      vehicle_id: 'v_5',
      vehicle_name: 'Hyundai Creta SX',
      vehicle_plate: 'BA 02 CHA 3312',
      vehicle_category: 'car',
      customer_name: 'Ramesh Adhikari',
      phone1: '9855011223',
      phone2: '9845099887',
      phone3: '',
      phone4: '',
      start_date_bs: '2083-08-05',
      expected_return_date_bs: '2083-08-08',
      return_date_bs: '2083-08-08',
      total_days: 3,
      advance_amount: 10000,
      amount_paid: 10000,
      rental_branch: 'Gaindakot-4, Congress Chowk, Nawalpur (Bigmart Aagadi)',
      status: 'rented',
      notes: 'Self drive Bharatpur to Pokhara',
      created_at: new Date(Date.now() - 3 * 3600000).toISOString(),
    },
    {
      id: 'hist_active_v3',
      vehicle_id: 'v_3',
      vehicle_name: 'Yamaha MT-15 V2',
      vehicle_plate: 'NA 48 PA 1290',
      vehicle_category: 'bike',
      customer_name: 'Suman Shrestha',
      phone1: '9855023456',
      phone2: '9812345678',
      phone3: '9845678901',
      phone4: '',
      start_date_bs: '2083-08-10',
      expected_return_date_bs: '2083-08-13',
      return_date_bs: '2083-08-13',
      total_days: 3,
      advance_amount: 2000,
      amount_paid: 2000,
      rental_branch: 'Gaindakot-4, Congress Chowk, Nawalpur (Bigmart Aagadi)',
      status: 'booked',
      notes: 'Booked for Sauraha trip',
      created_at: new Date(Date.now() - 6 * 3600000).toISOString(),
    },
    {
      id: 'hist_active_v1',
      vehicle_id: 'v_1',
      vehicle_name: 'Royal Enfield Classic 350',
      vehicle_plate: 'BA 03 PA 9901',
      vehicle_category: 'bike',
      customer_name: 'Bikash Thapa',
      phone1: '9845012345',
      phone2: '9801234567',
      phone3: '',
      phone4: '',
      start_date_bs: '2083-08-04',
      expected_return_date_bs: '2083-08-09',
      return_date_bs: '2083-08-09',
      total_days: 5,
      advance_amount: 5000,
      amount_paid: 5000,
      rental_branch: 'Bharatpur-10, Balmandir Road (Nearby Aroma College)',
      status: 'rented',
      notes: 'Deposit license submitted',
      created_at: new Date(Date.now() - 12 * 3600000).toISOString(),
    },
    {
      id: 'hist_1',
      vehicle_id: 'v_2',
      vehicle_name: 'TVS Ntorq 125 Race Edition',
      vehicle_plate: 'BA 03 PA 4521',
      vehicle_category: 'scooty',
      customer_name: 'Anup Poudel',
      phone1: '9845112233',
      phone2: '9804556677',
      phone3: '',
      phone4: '',
      start_date_bs: '2083-08-01',
      expected_return_date_bs: '2083-08-03',
      return_date_bs: '2083-08-03',
      total_days: 2,
      advance_amount: 2400,
      amount_paid: 2400,
      rental_branch: 'Bharatpur-10, Balmandir Road (Nearby Aroma College)',
      status: 'completed',
      notes: 'Returned on time in good condition',
      created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: 'hist_2',
      vehicle_id: 'v_1',
      vehicle_name: 'Royal Enfield Classic 350',
      vehicle_plate: 'BA 03 PA 9901',
      vehicle_category: 'bike',
      customer_name: 'Prakash Gurung',
      phone1: '9855044556',
      phone2: '9812998877',
      phone3: '9845001122',
      phone4: '',
      start_date_bs: '2083-07-25',
      expected_return_date_bs: '2083-07-28',
      return_date_bs: '2083-07-28',
      total_days: 3,
      advance_amount: 7500,
      amount_paid: 7500,
      rental_branch: 'Bharatpur-10, Balmandir Road (Nearby Aroma College)',
      status: 'completed',
      notes: 'Trip to Chitwan National Park',
      created_at: new Date(Date.now() - 7 * 86400000).toISOString(),
    },
    {
      id: 'hist_3',
      vehicle_id: 'v_6',
      vehicle_name: 'Maruti Suzuki Swift ZXi',
      vehicle_plate: 'BA 03 CHA 8721',
      vehicle_category: 'car',
      customer_name: 'Bikash Thapa',
      phone1: '9845012345',
      phone2: '9801234567',
      phone3: '',
      phone4: '',
      start_date_bs: '2083-07-18',
      expected_return_date_bs: '2083-07-20',
      return_date_bs: '2083-07-20',
      total_days: 2,
      advance_amount: 4500,
      amount_paid: 9000,
      rental_branch: 'Bharatpur-10, Balmandir Road (Nearby Aroma College)',
      status: 'completed',
      notes: 'Family trip to Lumbini, full payment cleared',
      created_at: new Date(Date.now() - 14 * 86400000).toISOString(),
    },
  ],
};

let memData: DatabaseSchema = { vehicles: [], history: [] };

function saveFileData() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(memData, null, 2), 'utf8');
  } catch (err) {
    console.error('Error saving JSON DB file:', err);
  }
}

function syncActiveRentalsToHistory() {
  if (!Array.isArray(memData.vehicles)) memData.vehicles = [];
  if (!Array.isArray(memData.history)) memData.history = [];

  let changed = false;

  for (const h of memData.history) {
    if (!h.status) {
      h.status = 'completed';
      changed = true;
    }
  }

  for (const v of memData.vehicles) {
    if ((v.status === 'rented' || v.status === 'booked') && v.current_rental) {
      const cr = v.current_rental;
      const existing = cr.history_id
        ? memData.history.find((h) => h.id === cr.history_id)
        : memData.history.find(
            (h) => h.vehicle_id === v.id && (h.status === 'rented' || h.status === 'booked')
          );

      if (!existing) {
        const histId = cr.history_id || `hist_${Date.now()}_${v.id}`;
        cr.history_id = histId;
        memData.history.unshift({
          id: histId,
          vehicle_id: v.id,
          vehicle_name: v.name,
          vehicle_plate: v.plate_number,
          vehicle_category: v.category,
          customer_name: cr.customer_name || '',
          phone1: cr.phone1 || '',
          phone2: cr.phone2 || '',
          phone3: cr.phone3 || '',
          phone4: cr.phone4 || '',
          start_date_bs: cr.start_date_bs || '',
          expected_return_date_bs: cr.expected_return_date_bs || '',
          return_date_bs: cr.expected_return_date_bs || '',
          total_days: Number(cr.total_days) || 1,
          advance_amount: Number(cr.advance_amount) || 0,
          amount_paid: Number(cr.advance_amount) || 0,
          rental_branch: cr.rental_branch || '',
          status: v.status,
          notes: cr.notes || '',
          created_at: cr.created_at || new Date().toISOString(),
        });
        changed = true;
      } else {
        if (!cr.history_id) {
          cr.history_id = existing.id;
          changed = true;
        }
        if (existing.status !== v.status) {
          existing.status = v.status;
          changed = true;
        }
      }
    }
  }

  if (changed) {
    saveFileData();
  }
}

function loadFileData() {
  if (fs.existsSync(DB_FILE)) {
    try {
      const content = fs.readFileSync(DB_FILE, 'utf8');
      memData = JSON.parse(content) as DatabaseSchema;
      syncActiveRentalsToHistory();
      return;
    } catch (err) {
      console.error('Error reading JSON DB file, initializing seed data:', err);
    }
  }
  memData = JSON.parse(JSON.stringify(initialData)) as DatabaseSchema;
  saveFileData();
}

loadFileData();

export async function getState(): Promise<RentalAppState> {
  return {
    vehicles: memData.vehicles,
    history: memData.history,
    isMysql: false,
  };
}

export interface AddVehicleInput {
  name: string;
  category: VehicleCategory;
  plate_number: string;
  photo?: string;
  rate_per_day: number | string;
}

export async function addVehicle(vData: AddVehicleInput): Promise<Vehicle> {
  const newVehicle: Vehicle = {
    id: `v_${Date.now()}`,
    name: (vData.name || 'Untitled Vehicle').trim(),
    category: vData.category || 'bike',
    plate_number: (vData.plate_number || '').trim().toUpperCase(),
    photo: vData.photo || '',
    rate_per_day: Number(vData.rate_per_day) || 0,
    status: 'available',
    current_rental: null,
    created_at: new Date().toISOString(),
  };

  memData.vehicles.unshift(newVehicle);
  saveFileData();
  return newVehicle;
}

export async function updateVehicle(
  id: string,
  updates: Partial<Vehicle>
): Promise<Vehicle | null> {
  const index = memData.vehicles.findIndex((v) => v.id === id);
  if (index === -1) return null;

  const current = memData.vehicles[index];
  const updated: Vehicle = {
    ...current,
    name: updates.name !== undefined ? String(updates.name).trim() : current.name,
    category: updates.category !== undefined ? updates.category : current.category,
    plate_number:
      updates.plate_number !== undefined
        ? String(updates.plate_number).trim().toUpperCase()
        : current.plate_number,
    photo: updates.photo !== undefined ? updates.photo : current.photo,
    rate_per_day:
      updates.rate_per_day !== undefined
        ? Number(updates.rate_per_day) || 0
        : current.rate_per_day,
    status: updates.status !== undefined ? updates.status : current.status,
    current_rental:
      updates.current_rental !== undefined ? updates.current_rental : current.current_rental,
    updated_at: new Date().toISOString(),
  };

  memData.vehicles[index] = updated;
  saveFileData();
  return updated;
}

export async function deleteVehicle(id: string): Promise<boolean> {
  const index = memData.vehicles.findIndex((v) => v.id === id);
  if (index === -1) return false;

  memData.vehicles.splice(index, 1);
  saveFileData();
  return true;
}

export interface RentOrBookInput {
  history_id?: string;
  action_type?: 'rented' | 'booked';
  customer_name: string;
  phone1: string;
  phone2?: string;
  phone3?: string;
  phone4?: string;
  start_date_bs: string;
  expected_return_date_bs?: string;
  total_days: number | string;
  advance_amount?: number | string;
  rental_branch?: string;
  notes?: string;
}

export async function rentOrBookVehicle(
  vehicleId: string,
  rentalData: RentOrBookInput
): Promise<{ vehicle: Vehicle; historyItem: RentalHistory } | null> {
  const index = memData.vehicles.findIndex((v) => v.id === vehicleId);
  if (index === -1) return null;

  const v = memData.vehicles[index];
  const status: 'rented' | 'booked' = rentalData.action_type === 'booked' ? 'booked' : 'rented';
  const nowIso = new Date().toISOString();
  const historyId = rentalData.history_id || v.current_rental?.history_id || `hist_${Date.now()}`;
  const advanceAmount = Number(rentalData.advance_amount) || 0;
  const totalDays = Math.max(1, parseInt(String(rentalData.total_days || 1), 10) || 1);

  const rentalRecord: ActiveRental = {
    history_id: historyId,
    customer_name: (rentalData.customer_name || '').trim(),
    phone1: (rentalData.phone1 || '').trim(),
    phone2: (rentalData.phone2 || '').trim(),
    phone3: (rentalData.phone3 || '').trim(),
    phone4: (rentalData.phone4 || '').trim(),
    start_date_bs: (rentalData.start_date_bs || '').trim(),
    expected_return_date_bs: (rentalData.expected_return_date_bs || '').trim(),
    total_days: totalDays,
    status,
    advance_amount: advanceAmount,
    rental_branch: (rentalData.rental_branch || '').trim(),
    notes: (rentalData.notes || '').trim(),
    created_at: v.current_rental?.created_at || nowIso,
  };

  const historyItem: RentalHistory = {
    id: historyId,
    vehicle_id: v.id,
    vehicle_name: v.name,
    vehicle_plate: v.plate_number,
    vehicle_category: v.category,
    customer_name: rentalRecord.customer_name,
    phone1: rentalRecord.phone1,
    phone2: rentalRecord.phone2,
    phone3: rentalRecord.phone3,
    phone4: rentalRecord.phone4,
    start_date_bs: rentalRecord.start_date_bs,
    expected_return_date_bs: rentalRecord.expected_return_date_bs,
    return_date_bs: rentalRecord.expected_return_date_bs,
    total_days: totalDays,
    advance_amount: advanceAmount,
    amount_paid: advanceAmount,
    rental_branch: rentalRecord.rental_branch,
    status,
    notes: rentalRecord.notes,
    created_at: rentalRecord.created_at || nowIso,
    updated_at: nowIso,
  };

  v.status = status;
  v.current_rental = rentalRecord;
  v.updated_at = nowIso;

  const existingHistIdx = memData.history.findIndex((h) => h.id === historyId);
  if (existingHistIdx !== -1) {
    memData.history[existingHistIdx] = historyItem;
  } else {
    memData.history.unshift(historyItem);
  }

  saveFileData();
  return { vehicle: v, historyItem };
}

export interface ReturnVehicleInput {
  return_date_bs?: string;
  total_days?: number | string;
  amount_paid?: number | string;
  notes?: string;
  customer_name?: string;
  phone1?: string;
  start_date_bs?: string;
}

export async function returnVehicle(
  vehicleId: string,
  returnData: ReturnVehicleInput
): Promise<{ vehicle: Vehicle; history: RentalHistory } | null> {
  const index = memData.vehicles.findIndex((v) => v.id === vehicleId);
  if (index === -1) return null;

  const v = memData.vehicles[index];
  const cr = v.current_rental;
  const nowIso = new Date().toISOString();

  let existingIdx = -1;
  if (cr?.history_id) {
    existingIdx = memData.history.findIndex((h) => h.id === cr.history_id);
  }
  if (existingIdx === -1) {
    existingIdx = memData.history.findIndex(
      (h) => h.vehicle_id === v.id && (h.status === 'rented' || h.status === 'booked')
    );
  }

  const returnDateBs = (returnData.return_date_bs || cr?.expected_return_date_bs || '').trim();
  const totalDays = Math.max(
    1,
    parseInt(String(returnData.total_days ?? cr?.total_days ?? 1), 10) || 1
  );
  const amountPaid =
    returnData.amount_paid !== undefined && returnData.amount_paid !== ''
      ? Number(returnData.amount_paid) || 0
      : Number(cr?.advance_amount) || 0;
  const notes =
    returnData.notes !== undefined && returnData.notes !== ''
      ? returnData.notes.trim()
      : cr?.notes || '';

  let historyItem: RentalHistory;

  if (existingIdx !== -1) {
    const existing = memData.history[existingIdx];
    historyItem = {
      ...existing,
      vehicle_name: v.name,
      vehicle_plate: v.plate_number,
      vehicle_category: v.category,
      return_date_bs: returnDateBs,
      total_days: totalDays,
      amount_paid: amountPaid,
      status: 'completed',
      notes,
      updated_at: nowIso,
    };
    memData.history[existingIdx] = historyItem;
  } else {
    historyItem = {
      id: cr?.history_id || `hist_${Date.now()}`,
      vehicle_id: v.id,
      vehicle_name: v.name,
      vehicle_plate: v.plate_number,
      vehicle_category: v.category,
      customer_name: cr?.customer_name || returnData.customer_name || 'Customer',
      phone1: cr?.phone1 || returnData.phone1 || '',
      phone2: cr?.phone2 || '',
      phone3: cr?.phone3 || '',
      phone4: cr?.phone4 || '',
      start_date_bs: cr?.start_date_bs || returnData.start_date_bs || '',
      expected_return_date_bs: cr?.expected_return_date_bs || '',
      return_date_bs: returnDateBs,
      total_days: totalDays,
      advance_amount: Number(cr?.advance_amount) || 0,
      amount_paid: amountPaid,
      rental_branch: cr?.rental_branch || '',
      status: 'completed',
      notes,
      created_at: cr?.created_at || nowIso,
      updated_at: nowIso,
    };
    memData.history.unshift(historyItem);
  }

  v.status = 'available';
  v.current_rental = null;
  v.updated_at = nowIso;
  saveFileData();

  return { vehicle: v, history: historyItem };
}

export async function deleteHistory(historyId: string): Promise<boolean> {
  const index = memData.history.findIndex((h) => h.id === historyId);
  if (index === -1) return false;

  memData.history.splice(index, 1);
  saveFileData();
  return true;
}

export function getDbStatus() {
  return {
    isMysql: false,
    isServerless: false,
    engine: 'persistent-json',
    file: DB_FILE,
  };
}
