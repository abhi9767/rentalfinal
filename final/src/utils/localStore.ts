import type {
  ActiveRental,
  RentalAppState,
  RentalHistory,
  Vehicle,
  VehicleCategory,
} from '../types';

const STORAGE_KEY = 'bharatpur_rental_state_v1';

const SEED_STATE: RentalAppState = {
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

function readState(): RentalAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RentalAppState;
      if (Array.isArray(parsed.vehicles) && Array.isArray(parsed.history)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed state if storage cannot be parsed
  }
  const initial = JSON.parse(JSON.stringify(SEED_STATE)) as RentalAppState;
  writeState(initial);
  return initial;
}

function writeState(state: RentalAppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getLocalState(): RentalAppState {
  return readState();
}

export function addLocalVehicle(input: {
  name: string;
  category: VehicleCategory;
  plate_number: string;
  rate_per_day: number;
  photo: string;
}): RentalAppState {
  const state = readState();
  const vehicle: Vehicle = {
    id: `v_${Date.now()}`,
    name: input.name.trim(),
    category: input.category,
    plate_number: input.plate_number.trim().toUpperCase(),
    photo: input.photo || '',
    rate_per_day: Number(input.rate_per_day) || 0,
    status: 'available',
    current_rental: null,
    created_at: new Date().toISOString(),
  };
  state.vehicles.unshift(vehicle);
  writeState(state);
  return state;
}

export function updateLocalVehicle(
  id: string,
  updates: Partial<Vehicle>
): RentalAppState {
  const state = readState();
  const idx = state.vehicles.findIndex((v) => v.id === id);
  if (idx !== -1) {
    state.vehicles[idx] = {
      ...state.vehicles[idx],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    writeState(state);
  }
  return state;
}

export function deleteLocalVehicle(id: string): RentalAppState {
  const state = readState();
  state.vehicles = state.vehicles.filter((v) => v.id !== id);
  writeState(state);
  return state;
}

export function rentOrBookLocalVehicle(payload: {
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
}): RentalAppState {
  const state = readState();
  const idx = state.vehicles.findIndex((v) => v.id === payload.vehicle_id);
  if (idx === -1) return state;

  const v = state.vehicles[idx];
  const nowIso = new Date().toISOString();
  const status = payload.action_type === 'booked' ? 'booked' : 'rented';
  const historyId =
    payload.history_id || v.current_rental?.history_id || `hist_${Date.now()}`;
  const totalDays = Math.max(1, Number(payload.total_days) || 1);
  const advanceAmount = Number(payload.advance_amount) || 0;

  const rentalRecord: ActiveRental = {
    history_id: historyId,
    customer_name: payload.customer_name.trim(),
    phone1: payload.phone1.trim(),
    phone2: payload.phone2.trim(),
    phone3: payload.phone3.trim(),
    phone4: payload.phone4.trim(),
    start_date_bs: payload.start_date_bs.trim(),
    expected_return_date_bs: payload.expected_return_date_bs.trim(),
    total_days: totalDays,
    status,
    advance_amount: advanceAmount,
    rental_branch: payload.rental_branch.trim(),
    notes: payload.notes.trim(),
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

  const hIdx = state.history.findIndex((h) => h.id === historyId);
  if (hIdx !== -1) {
    state.history[hIdx] = historyItem;
  } else {
    state.history.unshift(historyItem);
  }

  writeState(state);
  return state;
}

export function returnLocalVehicle(payload: {
  vehicle_id: string;
  return_date_bs: string;
  total_days: number;
  amount_paid: number;
  notes: string;
}): RentalAppState {
  const state = readState();
  const idx = state.vehicles.findIndex((v) => v.id === payload.vehicle_id);
  if (idx === -1) return state;

  const v = state.vehicles[idx];
  const cr = v.current_rental;
  const nowIso = new Date().toISOString();

  let hIdx = -1;
  if (cr?.history_id) {
    hIdx = state.history.findIndex((h) => h.id === cr.history_id);
  }
  if (hIdx === -1) {
    hIdx = state.history.findIndex(
      (h) => h.vehicle_id === v.id && (h.status === 'rented' || h.status === 'booked')
    );
  }

  if (hIdx !== -1) {
    state.history[hIdx] = {
      ...state.history[hIdx],
      vehicle_name: v.name,
      vehicle_plate: v.plate_number,
      vehicle_category: v.category,
      return_date_bs: payload.return_date_bs.trim(),
      total_days: Math.max(1, Number(payload.total_days) || 1),
      amount_paid: Math.max(0, Number(payload.amount_paid) || 0),
      status: 'completed',
      notes: payload.notes.trim(),
      updated_at: nowIso,
    };
  } else if (cr) {
    state.history.unshift({
      id: cr.history_id || `hist_${Date.now()}`,
      vehicle_id: v.id,
      vehicle_name: v.name,
      vehicle_plate: v.plate_number,
      vehicle_category: v.category,
      customer_name: cr.customer_name,
      phone1: cr.phone1,
      phone2: cr.phone2,
      phone3: cr.phone3,
      phone4: cr.phone4,
      start_date_bs: cr.start_date_bs,
      expected_return_date_bs: cr.expected_return_date_bs,
      return_date_bs: payload.return_date_bs.trim(),
      total_days: Math.max(1, Number(payload.total_days) || 1),
      advance_amount: Number(cr.advance_amount) || 0,
      amount_paid: Math.max(0, Number(payload.amount_paid) || 0),
      rental_branch: cr.rental_branch || '',
      status: 'completed',
      notes: payload.notes.trim(),
      created_at: cr.created_at || nowIso,
      updated_at: nowIso,
    });
  }

  v.status = 'available';
  v.current_rental = null;
  v.updated_at = nowIso;
  writeState(state);
  return state;
}

export function deleteLocalHistory(historyId: string): RentalAppState {
  const state = readState();
  state.history = state.history.filter((h) => h.id !== historyId);
  writeState(state);
  return state;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file'));
    reader.readAsDataURL(file);
  });
}
