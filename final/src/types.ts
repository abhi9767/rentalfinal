export type VehicleCategory = 'bike' | 'scooty' | 'car';

export type VehicleStatus = 'available' | 'rented' | 'booked';

export type HistoryStatus = 'rented' | 'booked' | 'completed';

export interface ActiveRental {
  history_id: string;
  customer_name: string;
  phone1: string;
  phone2: string;
  phone3: string;
  phone4: string;
  start_date_bs: string;
  expected_return_date_bs: string;
  total_days: number;
  status: 'rented' | 'booked';
  advance_amount: number;
  rental_branch?: string;
  notes: string;
  created_at?: string;
}

export interface Vehicle {
  id: string;
  name: string;
  category: VehicleCategory;
  plate_number: string;
  photo: string;
  rate_per_day: number;
  status: VehicleStatus;
  current_rental: ActiveRental | null;
  created_at: string;
  updated_at?: string;
}

export interface RentalHistory {
  id: string;
  vehicle_id: string;
  vehicle_name: string;
  vehicle_plate: string;
  vehicle_category: VehicleCategory;
  customer_name: string;
  phone1: string;
  phone2: string;
  phone3: string;
  phone4: string;
  start_date_bs: string;
  expected_return_date_bs: string;
  return_date_bs: string;
  total_days: number;
  advance_amount: number;
  amount_paid: number;
  rental_branch?: string;
  status: HistoryStatus;
  notes: string;
  created_at: string;
  updated_at?: string;
}

export interface RentalAppState {
  vehicles: Vehicle[];
  history: RentalHistory[];
  isMysql?: boolean;
  dbStatus?: {
    isMysql?: boolean;
    isServerless?: boolean;
    engine?: string;
  };
}

export interface StateUpdatePayload {
  action: string;
  data?: unknown;
  state: RentalAppState;
  timestamp: number;
}
