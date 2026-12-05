import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ActiveRental,
  HistoryStatus,
  RentalHistory,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
} from '../types';

export interface StaffMemberRecord {
  uid: string;
  shopOwnerId: string;
  displayName: string;
  branch: string;
  addedBy: string;
  createdAt: string;
}

const MAX_STR = {
  id: 128,
  name: 120,
  plate: 40,
  photo: 200000,
  phone: 30,
  dateBs: 20,
  branch: 160,
  notes: 1000,
  createdAtStr: 64,
};

function clampString(value: unknown, maxLength: number): string {
  return String(value ?? '').trim().slice(0, maxLength);
}

function clampNonEmpty(value: unknown, maxLength: number, fallback: string): string {
  const s = clampString(value, maxLength);
  return s.length > 0 ? s : fallback.slice(0, maxLength);
}

function sanitizeId(value: string, fallbackPrefix = 'id'): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, MAX_STR.id);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now()}`;
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function clampMoney(value: unknown, max = 10000000): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(max, Math.round(n * 100) / 100);
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

export async function compressImageForSync(file: File): Promise<string> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Selected image is too large (max 15 MB).');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image file.'));
      el.src = imageUrl;
    });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }

    const attempts: Array<{ maxDim: number; quality: number }> = [
      { maxDim: 720, quality: 0.72 },
      { maxDim: 560, quality: 0.62 },
      { maxDim: 440, quality: 0.52 },
      { maxDim: 320, quality: 0.45 },
    ];

    for (const attempt of attempts) {
      const scale = Math.min(1, attempt.maxDim / Math.max(img.width, img.height, 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= 175000) {
        return dataUrl;
      }
    }

    throw new Error('Image could not be compressed below 175 KB for real-time sync. Try a smaller photo or image URL.');
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export async function resolveWorkspaceOwnerId(user: User): Promise<string> {
  const path = `staff/${user.uid}`;
  try {
    const staffSnap = await getDoc(doc(db, 'staff', user.uid));
    if (staffSnap.exists()) {
      const data = staffSnap.data();
      if (typeof data.shopOwnerId === 'string' && data.shopOwnerId.length > 0) {
        return data.shopOwnerId;
      }
    }
    return user.uid;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkIfSampleSeeded(workspaceOwnerId: string): Promise<boolean> {
  const metaId = sanitizeId(`seed_${workspaceOwnerId}`);
  const path = `shop_meta/${metaId}`;
  try {
    const snap = await getDoc(doc(db, 'shop_meta', metaId));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToFleetAndRentals(
  workspaceOwnerId: string,
  onData: (vehicles: Vehicle[], history: RentalHistory[]) => void,
  onError: (err: Error) => void
): () => void {
  let latestVehicles: Vehicle[] = [];
  let latestHistory: RentalHistory[] = [];
  let vehiclesReady = false;
  let historyReady = false;

  const emitIfReady = () => {
    if (vehiclesReady && historyReady) {
      onData(latestVehicles, latestHistory);
    }
  };

  const vehiclesQuery = query(
    collection(db, 'vehicles'),
    where('ownerId', '==', workspaceOwnerId),
    limit(100)
  );

  const rentalsQuery = query(
    collection(db, 'rentals'),
    where('ownerId', '==', workspaceOwnerId),
    limit(250)
  );

  const unsubVehicles = onSnapshot(
    vehiclesQuery,
    (snapshot) => {
      const items: Vehicle[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          name: String(raw.name || ''),
          category: (raw.category as VehicleCategory) || 'bike',
          plate_number: String(raw.plate_number || ''),
          photo: String(raw.photo || ''),
          rate_per_day: Number(raw.rate_per_day) || 0,
          status: (raw.status as VehicleStatus) || 'available',
          current_rental: (raw.current_rental as ActiveRental | null) ?? null,
          created_at: tsToIso(raw.createdAt),
          updated_at: tsToIso(raw.updatedAt),
        };
      });
      items.sort((a, b) => b.created_at.localeCompare(a.created_at));
      latestVehicles = items;
      vehiclesReady = true;
      emitIfReady();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'vehicles');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubRentals = onSnapshot(
    rentalsQuery,
    (snapshot) => {
      const items: RentalHistory[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          vehicle_id: String(raw.vehicle_id || ''),
          vehicle_name: String(raw.vehicle_name || ''),
          vehicle_plate: String(raw.vehicle_plate || ''),
          vehicle_category: (raw.vehicle_category as VehicleCategory) || 'bike',
          customer_name: String(raw.customer_name || ''),
          phone1: String(raw.phone1 || ''),
          phone2: String(raw.phone2 || ''),
          phone3: String(raw.phone3 || ''),
          phone4: String(raw.phone4 || ''),
          start_date_bs: String(raw.start_date_bs || ''),
          expected_return_date_bs: String(raw.expected_return_date_bs || ''),
          return_date_bs: String(raw.return_date_bs || ''),
          total_days: Number(raw.total_days) || 1,
          advance_amount: Number(raw.advance_amount) || 0,
          amount_paid: Number(raw.amount_paid) || 0,
          rental_branch: String(raw.rental_branch || ''),
          status: (raw.status as HistoryStatus) || 'completed',
          notes: String(raw.notes || ''),
          created_at: tsToIso(raw.createdAt),
          updated_at: tsToIso(raw.updatedAt),
        };
      });
      items.sort((a, b) => b.created_at.localeCompare(a.created_at));
      latestHistory = items;
      historyReady = true;
      emitIfReady();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'rentals');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  return () => {
    unsubVehicles();
    unsubRentals();
  };
}

export async function saveVehicleFirestore(
  workspaceOwnerId: string,
  payload: {
    id?: string;
    name: string;
    category: VehicleCategory;
    plate_number: string;
    rate_per_day: number;
    photo: string;
  }
): Promise<void> {
  const safeName = clampNonEmpty(payload.name, MAX_STR.name, 'Vehicle');
  const safePlate = clampNonEmpty(payload.plate_number, MAX_STR.plate, 'PLATE').toUpperCase();
  const safePhoto = clampString(payload.photo, MAX_STR.photo);
  const safeRate = clampMoney(payload.rate_per_day, 1000000);
  const safeCategory: VehicleCategory =
    payload.category === 'scooty' || payload.category === 'car' ? payload.category : 'bike';

  if (payload.id) {
    const vehicleId = sanitizeId(payload.id, 'v');
    const path = `vehicles/${vehicleId}`;
    try {
      await updateDoc(doc(db, 'vehicles', vehicleId), {
        name: safeName,
        category: safeCategory,
        plate_number: safePlate,
        photo: safePhoto,
        rate_per_day: safeRate,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  const randomSuffix = Math.random().toString(36).slice(2, 7);
  const vehicleId = sanitizeId(`v_${Date.now()}_${randomSuffix}`);
  const path = `vehicles/${vehicleId}`;
  try {
    await setDoc(doc(db, 'vehicles', vehicleId), {
      ownerId: sanitizeId(workspaceOwnerId),
      name: safeName,
      category: safeCategory,
      plate_number: safePlate,
      photo: safePhoto,
      rate_per_day: safeRate,
      status: 'available',
      current_rental: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteVehicleFirestore(vehicleId: string): Promise<void> {
  const safeId = sanitizeId(vehicleId);
  const path = `vehicles/${safeId}`;
  try {
    await deleteDoc(doc(db, 'vehicles', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function rentOrBookVehicleFirestore(
  workspaceOwnerId: string,
  vehicle: Vehicle,
  payload: {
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
  }
): Promise<void> {
  const safeOwnerId = sanitizeId(workspaceOwnerId);
  const vehicleId = sanitizeId(vehicle.id);
  const isExistingActiveRecord = Boolean(
    payload.history_id || vehicle.current_rental?.history_id
  );
  const historyId = sanitizeId(
    payload.history_id ||
      vehicle.current_rental?.history_id ||
      `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );

  const status: 'rented' | 'booked' = payload.action_type === 'booked' ? 'booked' : 'rented';
  const totalDays = clampInt(payload.total_days, 1, 3650);
  const advanceAmount = clampMoney(payload.advance_amount, 10000000);
  const startDateBs = clampNonEmpty(payload.start_date_bs, MAX_STR.dateBs, '2083-08-19');
  const expectedReturnBs = clampString(payload.expected_return_date_bs, MAX_STR.dateBs);
  const customerName = clampNonEmpty(payload.customer_name, MAX_STR.name, 'Customer');
  const phone1 = clampNonEmpty(payload.phone1, MAX_STR.phone, 'N/A');
  const phone2 = clampString(payload.phone2, MAX_STR.phone);
  const phone3 = clampString(payload.phone3, MAX_STR.phone);
  const phone4 = clampString(payload.phone4, MAX_STR.phone);
  const rentalBranch = clampString(payload.rental_branch, MAX_STR.branch);
  const notes = clampString(payload.notes, MAX_STR.notes);
  const createdIso = clampString(
    vehicle.current_rental?.created_at || new Date().toISOString(),
    MAX_STR.createdAtStr
  );

  const activeRental: ActiveRental = {
    history_id: historyId,
    customer_name: customerName,
    phone1,
    phone2,
    phone3,
    phone4,
    start_date_bs: startDateBs,
    expected_return_date_bs: expectedReturnBs,
    total_days: totalDays,
    status,
    advance_amount: advanceAmount,
    rental_branch: rentalBranch,
    notes,
    created_at: createdIso,
  };

  const batch = writeBatch(db);
  const vehicleRef = doc(db, 'vehicles', vehicleId);
  const rentalRef = doc(db, 'rentals', historyId);

  batch.update(vehicleRef, {
    status,
    current_rental: activeRental,
    updatedAt: serverTimestamp(),
  });

  if (isExistingActiveRecord) {
    batch.update(rentalRef, {
      vehicle_name: clampNonEmpty(vehicle.name, MAX_STR.name, 'Vehicle'),
      vehicle_plate: clampNonEmpty(vehicle.plate_number, MAX_STR.plate, 'PLATE'),
      vehicle_category: vehicle.category,
      customer_name: customerName,
      phone1,
      phone2,
      phone3,
      phone4,
      start_date_bs: startDateBs,
      expected_return_date_bs: expectedReturnBs,
      return_date_bs: expectedReturnBs,
      total_days: totalDays,
      advance_amount: advanceAmount,
      amount_paid: advanceAmount,
      rental_branch: rentalBranch,
      status,
      notes,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(rentalRef, {
      ownerId: safeOwnerId,
      vehicle_id: vehicleId,
      vehicle_name: clampNonEmpty(vehicle.name, MAX_STR.name, 'Vehicle'),
      vehicle_plate: clampNonEmpty(vehicle.plate_number, MAX_STR.plate, 'PLATE'),
      vehicle_category: vehicle.category,
      customer_name: customerName,
      phone1,
      phone2,
      phone3,
      phone4,
      start_date_bs: startDateBs,
      expected_return_date_bs: expectedReturnBs,
      return_date_bs: expectedReturnBs,
      total_days: totalDays,
      advance_amount: advanceAmount,
      amount_paid: advanceAmount,
      rental_branch: rentalBranch,
      status,
      notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `vehicles/${vehicleId}`);
  }
}

export async function returnVehicleFirestore(
  workspaceOwnerId: string,
  vehicle: Vehicle,
  history: RentalHistory[],
  payload: {
    vehicle_id: string;
    return_date_bs: string;
    total_days: number;
    amount_paid: number;
    notes: string;
  }
): Promise<void> {
  const safeOwnerId = sanitizeId(workspaceOwnerId);
  const vehicleId = sanitizeId(vehicle.id);
  const cr = vehicle.current_rental;

  const existingRecord =
    (cr?.history_id ? history.find((h) => h.id === cr.history_id) : undefined) ||
    history.find(
      (h) => h.vehicle_id === vehicleId && (h.status === 'rented' || h.status === 'booked')
    );

  const historyId = sanitizeId(
    existingRecord?.id || cr?.history_id || `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );

  const returnDateBs = clampString(payload.return_date_bs, MAX_STR.dateBs);
  const totalDays = clampInt(payload.total_days, 1, 3650);
  const amountPaid = clampMoney(payload.amount_paid, 10000000);
  const notes = clampString(payload.notes, MAX_STR.notes);

  const batch = writeBatch(db);
  const vehicleRef = doc(db, 'vehicles', vehicleId);
  const rentalRef = doc(db, 'rentals', historyId);

  batch.update(vehicleRef, {
    status: 'available',
    current_rental: null,
    updatedAt: serverTimestamp(),
  });

  if (existingRecord) {
    batch.update(rentalRef, {
      vehicle_name: clampNonEmpty(vehicle.name, MAX_STR.name, 'Vehicle'),
      vehicle_plate: clampNonEmpty(vehicle.plate_number, MAX_STR.plate, 'PLATE'),
      vehicle_category: vehicle.category,
      return_date_bs: returnDateBs,
      total_days: totalDays,
      amount_paid: amountPaid,
      status: 'completed',
      notes,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(rentalRef, {
      ownerId: safeOwnerId,
      vehicle_id: vehicleId,
      vehicle_name: clampNonEmpty(vehicle.name, MAX_STR.name, 'Vehicle'),
      vehicle_plate: clampNonEmpty(vehicle.plate_number, MAX_STR.plate, 'PLATE'),
      vehicle_category: vehicle.category,
      customer_name: clampNonEmpty(cr?.customer_name, MAX_STR.name, 'Customer'),
      phone1: clampNonEmpty(cr?.phone1, MAX_STR.phone, 'N/A'),
      phone2: clampString(cr?.phone2, MAX_STR.phone),
      phone3: clampString(cr?.phone3, MAX_STR.phone),
      phone4: clampString(cr?.phone4, MAX_STR.phone),
      start_date_bs: clampNonEmpty(cr?.start_date_bs, MAX_STR.dateBs, returnDateBs || '2083-08-19'),
      expected_return_date_bs: clampString(cr?.expected_return_date_bs, MAX_STR.dateBs),
      return_date_bs: returnDateBs,
      total_days: totalDays,
      advance_amount: clampMoney(cr?.advance_amount, 10000000),
      amount_paid: amountPaid,
      rental_branch: clampString(cr?.rental_branch, MAX_STR.branch),
      status: 'completed',
      notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rentals/${historyId}`);
  }
}

export async function deleteRentalHistoryFirestore(historyId: string): Promise<void> {
  const safeId = sanitizeId(historyId);
  const path = `rentals/${safeId}`;
  try {
    await deleteDoc(doc(db, 'rentals', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleFleetOnce(workspaceOwnerId: string): Promise<boolean> {
  const safeOwnerId = sanitizeId(workspaceOwnerId);
  const prefix = safeOwnerId.slice(0, 12);
  const metaId = sanitizeId(`seed_${safeOwnerId}`);
  const metaRef = doc(db, 'shop_meta', metaId);

  try {
    const existingMeta = await getDoc(metaRef);
    if (existingMeta.exists()) {
      return false;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `shop_meta/${metaId}`);
  }

  const v1 = sanitizeId(`${prefix}_v_1`);
  const v2 = sanitizeId(`${prefix}_v_2`);
  const v3 = sanitizeId(`${prefix}_v_3`);
  const v4 = sanitizeId(`${prefix}_v_4`);
  const v5 = sanitizeId(`${prefix}_v_5`);
  const v6 = sanitizeId(`${prefix}_v_6`);

  const hActive1 = sanitizeId(`${prefix}_hist_active_v1`);
  const hActive3 = sanitizeId(`${prefix}_hist_active_v3`);
  const hActive5 = sanitizeId(`${prefix}_hist_active_v5`);
  const h1 = sanitizeId(`${prefix}_hist_1`);
  const h2 = sanitizeId(`${prefix}_hist_2`);
  const h3 = sanitizeId(`${prefix}_hist_3`);

  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();

  batch.set(doc(db, 'vehicles', v1), {
    ownerId: safeOwnerId,
    name: 'Royal Enfield Classic 350',
    category: 'bike',
    plate_number: 'BA 03 PA 9901',
    photo: '/src/assets/images/vehicle_royal_enfield_1796440052407.jpg',
    rate_per_day: 2500,
    status: 'rented',
    current_rental: {
      history_id: hActive1,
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
      created_at: nowIso,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'vehicles', v2), {
    ownerId: safeOwnerId,
    name: 'TVS Ntorq 125 Race Edition',
    category: 'scooty',
    plate_number: 'BA 03 PA 4521',
    photo: '/src/assets/images/vehicle_tvs_ntorq_1796440053203.jpg',
    rate_per_day: 1200,
    status: 'available',
    current_rental: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'vehicles', v3), {
    ownerId: safeOwnerId,
    name: 'Yamaha MT-15 V2',
    category: 'bike',
    plate_number: 'NA 48 PA 1290',
    photo: '/src/assets/images/vehicle_yamaha_mt15_1796440053335.jpg',
    rate_per_day: 2200,
    status: 'booked',
    current_rental: {
      history_id: hActive3,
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
      created_at: nowIso,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'vehicles', v4), {
    ownerId: safeOwnerId,
    name: 'Honda Dio 110',
    category: 'scooty',
    plate_number: 'BA 02 PA 7890',
    photo: '/src/assets/images/vehicle_honda_dio_1796440053467.jpg',
    rate_per_day: 1000,
    status: 'available',
    current_rental: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'vehicles', v5), {
    ownerId: safeOwnerId,
    name: 'Hyundai Creta SX',
    category: 'car',
    plate_number: 'BA 02 CHA 3312',
    photo: '/src/assets/images/vehicle_hyundai_creta_1796440053720.jpg',
    rate_per_day: 6500,
    status: 'rented',
    current_rental: {
      history_id: hActive5,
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
      created_at: nowIso,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'vehicles', v6), {
    ownerId: safeOwnerId,
    name: 'Maruti Suzuki Swift ZXi',
    category: 'car',
    plate_number: 'BA 03 CHA 8721',
    photo: '/src/assets/images/vehicle_suzuki_swift_1796440053662.jpg',
    rate_per_day: 4500,
    status: 'available',
    current_rental: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'rentals', hActive5), {
    ownerId: safeOwnerId,
    vehicle_id: v5,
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'rentals', hActive3), {
    ownerId: safeOwnerId,
    vehicle_id: v3,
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'rentals', hActive1), {
    ownerId: safeOwnerId,
    vehicle_id: v1,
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'rentals', h1), {
    ownerId: safeOwnerId,
    vehicle_id: v2,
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'rentals', h2), {
    ownerId: safeOwnerId,
    vehicle_id: v1,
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'rentals', h3), {
    ownerId: safeOwnerId,
    vehicle_id: v6,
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(metaRef, {
    ownerId: safeOwnerId,
    seeded: true,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'vehicles');
  }
}

export async function listStaffMembers(workspaceOwnerId: string): Promise<StaffMemberRecord[]> {
  const safeOwnerId = sanitizeId(workspaceOwnerId);
  try {
    const q = query(
      collection(db, 'staff'),
      where('shopOwnerId', '==', safeOwnerId),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        shopOwnerId: String(data.shopOwnerId || ''),
        displayName: String(data.displayName || ''),
        branch: String(data.branch || ''),
        addedBy: String(data.addedBy || ''),
        createdAt: tsToIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'staff');
  }
}

export async function addStaffMember(
  workspaceOwnerId: string,
  addedByUid: string,
  input: { uid: string; displayName: string; branch: string }
): Promise<void> {
  const staffUid = sanitizeId(input.uid.trim());
  const path = `staff/${staffUid}`;
  try {
    await setDoc(doc(db, 'staff', staffUid), {
      uid: staffUid,
      shopOwnerId: sanitizeId(workspaceOwnerId),
      displayName: clampNonEmpty(input.displayName, MAX_STR.name, 'Branch Staff'),
      branch: clampString(input.branch, MAX_STR.branch),
      addedBy: sanitizeId(addedByUid),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeStaffMember(staffUid: string): Promise<void> {
  const safeUid = sanitizeId(staffUid);
  const path = `staff/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'staff', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
