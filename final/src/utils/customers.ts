import type { RentalHistory } from '../types';
import { formatPhones } from './format';

export interface CustomerProfile {
  id: string;
  displayName: string;
  phones: string[];
  primaryPhone: string;
  branches: string[];
  totalRentals: number;
  isRepeat: boolean;
  completedCount: number;
  activeCount: number;
  bookedCount: number;
  totalDays: number;
  totalPaid: number;
  totalAdvance: number;
  vehiclesUsed: string[];
  lastRentalDateBs: string;
  lastVehicleName: string;
  records: RentalHistory[];
}

export function normalizePhone(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

export function normalizeName(name?: string): string {
  return (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getRecordPhones(record: RentalHistory): string[] {
  return formatPhones(record.phone1, record.phone2, record.phone3, record.phone4);
}

/**
 * Groups rental ledger records into unified customer profiles.
 * Records sharing any normalized phone number (or exact normalized name when no phones conflict)
 * are unified under a single customer profile.
 */
export function buildCustomerProfiles(history: RentalHistory[]): CustomerProfile[] {
  if (!Array.isArray(history) || history.length === 0) return [];

  // Union-Find over history indices
  const n = history.length;
  const parent = Array.from({ length: n }, (_, i) => i);

  function find(x: number): number {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  function union(a: number, b: number) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  }

  const phoneToIdx = new Map<string, number>();
  const nameToIdx = new Map<string, number>();

  for (let i = 0; i < n; i++) {
    const rec = history[i];
    const normPhones = getRecordPhones(rec)
      .map((p) => normalizePhone(p))
      .filter((p) => p.length >= 7);

    let matchedByPhone = false;
    for (const np of normPhones) {
      const prev = phoneToIdx.get(np);
      if (prev !== undefined) {
        union(prev, i);
        matchedByPhone = true;
      } else {
        phoneToIdx.set(np, i);
      }
    }

    const normName = normalizeName(rec.customer_name);
    if (normName && normPhones.length === 0) {
      const prev = nameToIdx.get(normName);
      if (prev !== undefined) {
        union(prev, i);
      } else {
        nameToIdx.set(normName, i);
      }
    } else if (normName && !matchedByPhone) {
      // Also record name index for fallback linking of phoneless records
      if (!nameToIdx.has(normName)) {
        nameToIdx.set(normName, i);
      }
    }
  }

  // Group by root
  const clusters = new Map<number, RentalHistory[]>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    const list = clusters.get(r) || [];
    list.push(history[i]);
    clusters.set(r, list);
  }

  const profiles: CustomerProfile[] = [];
  for (const [, records] of clusters.entries()) {
    // Sort records newest first by created_at or start_date_bs
    const sorted = [...records].sort((a, b) => {
      const ta = new Date(a.created_at || 0).getTime();
      const tb = new Date(b.created_at || 0).getTime();
      if (tb !== ta) return tb - ta;
      return (b.start_date_bs || '').localeCompare(a.start_date_bs || '');
    });

    const uniquePhones: string[] = [];
    const seenNormPhones = new Set<string>();
    const branchSet = new Set<string>();
    const vehicleSet = new Set<string>();

    let completedCount = 0;
    let activeCount = 0;
    let bookedCount = 0;
    let totalDays = 0;
    let totalPaid = 0;
    let totalAdvance = 0;

    for (const rec of sorted) {
      for (const rawPhone of getRecordPhones(rec)) {
        const np = normalizePhone(rawPhone);
        if (np && !seenNormPhones.has(np)) {
          seenNormPhones.add(np);
          uniquePhones.push(rawPhone);
        } else if (!np && !uniquePhones.includes(rawPhone)) {
          uniquePhones.push(rawPhone);
        }
      }
      if (rec.rental_branch && rec.rental_branch.trim()) {
        branchSet.add(rec.rental_branch.trim());
      }
      if (rec.vehicle_name) {
        vehicleSet.add(`${rec.vehicle_name} (${rec.vehicle_plate})`);
      }

      if (rec.status === 'completed') completedCount += 1;
      else if (rec.status === 'rented') activeCount += 1;
      else if (rec.status === 'booked') bookedCount += 1;

      totalDays += Number(rec.total_days) || 0;
      totalPaid += Number(rec.amount_paid) || 0;
      totalAdvance += Number(rec.advance_amount) || 0;
    }

    const latest = sorted[0];
    const idSeed = seenNormPhones.values().next().value || normalizeName(latest.customer_name) || latest.id;

    profiles.push({
      id: `cust_${idSeed}`,
      displayName: latest.customer_name || 'Customer',
      phones: uniquePhones,
      primaryPhone: uniquePhones[0] || '',
      branches: Array.from(branchSet),
      totalRentals: sorted.length,
      isRepeat: sorted.length > 1,
      completedCount,
      activeCount,
      bookedCount,
      totalDays,
      totalPaid,
      totalAdvance,
      vehiclesUsed: Array.from(vehicleSet),
      lastRentalDateBs: latest.start_date_bs || '',
      lastVehicleName: latest.vehicle_name || '',
      records: sorted,
    });
  }

  // Sort by total rentals desc, then newest activity
  return profiles.sort((a, b) => {
    if (b.totalRentals !== a.totalRentals) return b.totalRentals - a.totalRentals;
    const ta = new Date(a.records[0]?.created_at || 0).getTime();
    const tb = new Date(b.records[0]?.created_at || 0).getTime();
    return tb - ta;
  });
}

/**
 * Finds the matching CustomerProfile for a given name and/or phone input.
 */
export function findCustomerProfile(
  profiles: CustomerProfile[],
  query: { name?: string; phone?: string }
): CustomerProfile | null {
  const normPhone = normalizePhone(query.phone);
  const normName = normalizeName(query.name);

  if (normPhone.length >= 7) {
    const byPhone = profiles.find((p) =>
      p.phones.some((ph) => normalizePhone(ph) === normPhone)
    );
    if (byPhone) return byPhone;
  }

  if (normName.length >= 2) {
    const byExactName = profiles.find((p) => normalizeName(p.displayName) === normName);
    if (byExactName) return byExactName;
  }

  return null;
}

/**
 * Suggests matching customers while typing name or phone in dispatch form.
 */
export function searchCustomerSuggestions(
  profiles: CustomerProfile[],
  nameQuery: string,
  phoneQuery: string
): CustomerProfile[] {
  const nq = normalizeName(nameQuery);
  const pq = (phoneQuery || '').replace(/\D/g, '');

  if (nq.length < 2 && pq.length < 3) return [];

  return profiles
    .filter((p) => {
      const nameMatch = nq.length >= 2 && normalizeName(p.displayName).includes(nq);
      const phoneMatch =
        pq.length >= 3 && p.phones.some((ph) => ph.replace(/\D/g, '').includes(pq));
      return nameMatch || phoneMatch;
    })
    .slice(0, 5);
}
