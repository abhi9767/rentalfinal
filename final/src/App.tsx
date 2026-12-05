import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Bike,
  CalendarClock,
  Car,
  ClipboardList,
  Download,
  LayoutGrid,
  List,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { auth, firebaseConfig, googleProvider } from './firebase';
import type {
  HistoryStatus,
  RentalHistory,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
} from './types';
import {
  checkIfSampleSeeded,
  deleteRentalHistoryFirestore,
  deleteVehicleFirestore,
  rentOrBookVehicleFirestore,
  resolveWorkspaceOwnerId,
  returnVehicleFirestore,
  saveVehicleFirestore,
  seedSampleFleetOnce,
  subscribeToFleetAndRentals,
} from './services/firestoreRentalService';
import {
  exportHistoryToCsv,
  formatNPR,
  formatPhones,
  getCategoryLabel,
  getStatusMeta,
} from './utils/format';
import {
  buildCustomerProfiles,
  findCustomerProfile,
  type CustomerProfile,
} from './utils/customers';
import { getCurrentNepaliDateTime } from './utils/nepaliDate';
import { VehicleImage } from './components/VehicleImage';
import { VehicleFormModal } from './components/VehicleFormModal';
import { RentBookModal } from './components/RentBookModal';
import { ReturnModal } from './components/ReturnModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CustomerHistoryModal } from './components/CustomerHistoryModal';
import { TeamAccessModal } from './components/TeamAccessModal';

type WorkspaceTab = 'fleet' | 'active' | 'customers' | 'ledger';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspaceOwnerId, setWorkspaceOwnerId] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [history, setHistory] = useState<RentalHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncLive, setSyncLive] = useState(false);
  const [sampleSeeded, setSampleSeeded] = useState(true);
  const [seedingBusy, setSeedingBusy] = useState(false);
  const [nepaliNow, setNepaliNow] = useState(() => getCurrentNepaliDateTime());

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('fleet');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | VehicleCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VehicleStatus>('all');
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState<'all' | HistoryStatus>('all');
  const [customerRepeatFilter, setCustomerRepeatFilter] = useState<'all' | 'repeat'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Modals
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);

  const [rentModalOpen, setRentModalOpen] = useState(false);
  const [rentTargetVehicle, setRentTargetVehicle] = useState<Vehicle | null>(null);
  const [rentInitialAction, setRentInitialAction] = useState<'rented' | 'booked'>('rented');

  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnTargetVehicle, setReturnTargetVehicle] = useState<Vehicle | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null);
  const [teamModalOpen, setTeamModalOpen] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    type: 'vehicle' | 'history';
    id: string;
    title: string;
    message: string;
  }>({
    open: false,
    type: 'vehicle',
    id: '',
    title: '',
    message: '',
  });
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Notification banner
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  const showNotice = useCallback((type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNepaliNow(getCurrentNepaliDateTime());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  function formatAuthError(err: unknown): string {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/popup-blocked') {
      return 'Your browser blocked the Google sign-in popup. Allow popups for this site or use the redirect option below.';
    }
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Domain "${host}" is not yet in Firebase Authorized domains. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Sign-in window was closed before completing login. Please try again.';
    }
    return err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
  }

  // Handle Google redirect sign-in return (used on Vercel / mobile when popups are blocked)
  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      setAuthError(formatAuthError(err));
    });
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;

      if (!nextUser) {
        setUser(null);
        setWorkspaceOwnerId('');
        setVehicles([]);
        setHistory([]);
        setSyncLive(false);
        setLoading(false);
        setAuthReady(true);
        return;
      }

      if (!nextUser.emailVerified) {
        setUser(null);
        setWorkspaceOwnerId('');
        setAuthError('Please sign in with a Google account that has a verified email.');
        setAuthReady(true);
        setLoading(false);
        return;
      }

      setAuthError('');
      setUser(nextUser);
      setLoading(true);
      try {
        const ownerId = await resolveWorkspaceOwnerId(nextUser);
        const alreadySeeded = await checkIfSampleSeeded(ownerId);
        if (!active) return;
        setWorkspaceOwnerId(ownerId);
        setSampleSeeded(alreadySeeded);
        setAuthReady(true);
      } catch (err) {
        if (!active) return;
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Real-time Firestore sync across all connected devices
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !workspaceOwnerId) return;

    setLoading(true);
    const unsubscribe = subscribeToFleetAndRentals(
      workspaceOwnerId,
      (nextVehicles, nextHistory) => {
        setVehicles(nextVehicles);
        setHistory(nextHistory);
        setSyncLive(true);
        setLoading(false);
      },
      (err) => {
        setSyncLive(false);
        setFatalError(err);
      }
    );

    return () => {
      unsubscribe();
      setSyncLive(false);
    };
  }, [authReady, user, workspaceOwnerId]);

  const isTopLevelWindow = typeof window !== 'undefined' && window.self === window.top;

  async function handleGoogleSignIn() {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (
        isTopLevelWindow &&
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(formatAuthError(redirectErr));
          setSigningIn(false);
          return;
        }
      }
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }

  async function handleRedirectSignIn() {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setAuthError(formatAuthError(err));
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  async function handleLoadSampleFleet() {
    if (!workspaceOwnerId) return;
    setSeedingBusy(true);
    try {
      const didSeed = await seedSampleFleetOnce(workspaceOwnerId);
      setSampleSeeded(true);
      if (didSeed) {
        showNotice('success', 'Sample Bharatpur & Gaindakot fleet loaded and synced.');
      } else {
        showNotice('success', 'Sample fleet was already initialized for this workspace.');
      }
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to load sample fleet');
    } finally {
      setSeedingBusy(false);
    }
  }

  // Derived metrics
  const metrics = useMemo(() => {
    const total = vehicles.length;
    const available = vehicles.filter((v) => v.status === 'available').length;
    const rented = vehicles.filter((v) => v.status === 'rented').length;
    const booked = vehicles.filter((v) => v.status === 'booked').length;
    const bikes = vehicles.filter((v) => v.category === 'bike').length;
    const scooties = vehicles.filter((v) => v.category === 'scooty').length;
    const cars = vehicles.filter((v) => v.category === 'car').length;
    const collectedRevenue = history.reduce((acc, h) => acc + (Number(h.amount_paid) || 0), 0);

    return {
      total,
      available,
      rented,
      booked,
      bikes,
      scooties,
      cars,
      collectedRevenue,
    };
  }, [vehicles, history]);

  // Filtered Fleet
  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (categoryFilter !== 'all' && v.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      const cr = v.current_rental;
      return (
        v.name.toLowerCase().includes(q) ||
        v.plate_number.toLowerCase().includes(q) ||
        (cr?.customer_name || '').toLowerCase().includes(q) ||
        (cr?.phone1 || '').toLowerCase().includes(q)
      );
    });
  }, [vehicles, searchQuery, categoryFilter, statusFilter]);

  // Active Trips (rented & booked)
  const activeTripVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (v.status !== 'rented' && v.status !== 'booked') return false;
      if (categoryFilter !== 'all' && v.category !== categoryFilter) return false;
      if (!q) return true;
      const cr = v.current_rental;
      return (
        v.name.toLowerCase().includes(q) ||
        v.plate_number.toLowerCase().includes(q) ||
        (cr?.customer_name || '').toLowerCase().includes(q) ||
        (cr?.phone1 || '').toLowerCase().includes(q) ||
        (cr?.phone2 || '').toLowerCase().includes(q)
      );
    });
  }, [vehicles, searchQuery, categoryFilter]);

  // Customer Profiles (grouped across all rentals)
  const customerProfiles = useMemo(() => buildCustomerProfiles(history), [history]);

  const repeatCustomerCount = useMemo(
    () => customerProfiles.filter((c) => c.isRepeat).length,
    [customerProfiles]
  );

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customerProfiles.filter((c) => {
      if (customerRepeatFilter === 'repeat' && !c.isRepeat) return false;
      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.phones.some((p) => p.toLowerCase().includes(q)) ||
        c.vehiclesUsed.some((v) => v.toLowerCase().includes(q)) ||
        c.records.some((r) => (r.notes || '').toLowerCase().includes(q))
      );
    });
  }, [customerProfiles, customerRepeatFilter, searchQuery]);

  const openCustomerHistoryByQuery = useCallback(
    (query: { name?: string; phone?: string }) => {
      const profile = findCustomerProfile(customerProfiles, query);
      if (profile) {
        setSelectedCustomer(profile);
      }
    },
    [customerProfiles]
  );

  // Filtered Ledger History
  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((h) => {
      if (ledgerStatusFilter !== 'all' && h.status !== ledgerStatusFilter) return false;
      if (categoryFilter !== 'all' && h.vehicle_category !== categoryFilter) return false;
      if (!q) return true;
      return (
        (h.customer_name || '').toLowerCase().includes(q) ||
        (h.vehicle_name || '').toLowerCase().includes(q) ||
        (h.vehicle_plate || '').toLowerCase().includes(q) ||
        (h.phone1 || '').toLowerCase().includes(q) ||
        (h.phone2 || '').toLowerCase().includes(q) ||
        (h.phone3 || '').toLowerCase().includes(q) ||
        (h.phone4 || '').toLowerCase().includes(q) ||
        (h.notes || '').toLowerCase().includes(q)
      );
    });
  }, [history, searchQuery, ledgerStatusFilter, categoryFilter]);

  // Firestore Handlers (real-time listeners push updates to all devices automatically)
  async function handleSaveVehicle(payload: {
    id?: string;
    name: string;
    category: VehicleCategory;
    plate_number: string;
    rate_per_day: number;
    photo: string;
  }) {
    if (!workspaceOwnerId) return;
    const isEdit = Boolean(payload.id);
    await saveVehicleFirestore(workspaceOwnerId, payload);
    showNotice('success', isEdit ? `${payload.name} updated.` : `${payload.name} added to fleet.`);
  }

  async function handleRentOrBook(payload: {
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
  }) {
    if (!workspaceOwnerId) return;
    const target = vehicles.find((v) => v.id === payload.vehicle_id);
    if (!target) {
      throw new Error('Selected vehicle could not be found.');
    }
    await rentOrBookVehicleFirestore(workspaceOwnerId, target, payload);
    showNotice(
      'success',
      payload.action_type === 'booked'
        ? `Booking confirmed for ${payload.customer_name}.`
        : `Vehicle dispatched to ${payload.customer_name}.`
    );
  }

  async function handleReturnVehicle(payload: {
    vehicle_id: string;
    return_date_bs: string;
    total_days: number;
    amount_paid: number;
    notes: string;
  }) {
    if (!workspaceOwnerId) return;
    const target = vehicles.find((v) => v.id === payload.vehicle_id);
    if (!target) {
      throw new Error('Selected vehicle could not be found.');
    }
    await returnVehicleFirestore(workspaceOwnerId, target, history, payload);
    showNotice('success', 'Vehicle return completed and logged in rental ledger.');
  }

  async function handleConfirmDelete() {
    setDeleteBusy(true);
    try {
      if (confirmState.type === 'vehicle') {
        await deleteVehicleFirestore(confirmState.id);
      } else {
        await deleteRentalHistoryFirestore(confirmState.id);
      }
      showNotice(
        'success',
        confirmState.type === 'vehicle' ? 'Vehicle removed from fleet.' : 'Ledger record deleted.'
      );
      setConfirmState((prev) => ({ ...prev, open: false }));
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to delete item');
    } finally {
      setDeleteBusy(false);
    }
  }

  function openAddVehicle() {
    setEditingVehicle(null);
    setVehicleModalOpen(true);
  }

  function openEditVehicle(vehicle: Vehicle) {
    setEditingVehicle(vehicle);
    setVehicleModalOpen(true);
  }

  function openRentModal(vehicle: Vehicle, mode: 'rented' | 'booked' = 'rented') {
    setRentTargetVehicle(vehicle);
    setRentInitialAction(mode);
    setRentModalOpen(true);
  }

  function openReturnModal(vehicle: Vehicle) {
    setReturnTargetVehicle(vehicle);
    setReturnModalOpen(true);
  }

  // Auth loading gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <img
            src="/assets/aistudio/logo_29b93353.PNG"
            alt="Bharatpur Bike & Car Rental"
            className="w-16 h-16 object-contain mx-auto"
          />
          <p className="text-sm font-medium text-slate-600">Connecting cloud dispatch...</p>
        </div>
      </div>
    );
  }

  // Sign-In screen when unauthenticated
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/logo_29b93353.PNG"
              alt="Bharatpur Bike & Car Rental"
              className="w-10 h-10 object-contain shrink-0"
            />
            <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
              Bharatpur Bike &amp; Car Rental
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-2.5 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">{nepaliNow.formattedFull}</span>
            <span aria-hidden="true">·</span>
            <time className="font-mono font-semibold text-teal-800 tabular-nums">
              {nepaliNow.timeFormatted} NST
            </time>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-7 space-y-6">
            <div className="text-center space-y-2">
              <img
                src="/assets/aistudio/logo_29b93353.PNG"
                alt="Bharatpur Bike & Car Rental"
                className="w-20 h-20 object-contain mx-auto"
              />
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Bharatpur Bike &amp; Car Rental
              </h1>
              <p className="text-sm text-slate-500">
                Real-time fleet dispatch, advance bookings &amp; repeat customer ledger across every device.
              </p>
            </div>

            {authError && (
              <div className="px-3.5 py-2.5 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-md space-y-1.5">
                <p>{authError}</p>
                {authError.includes('Authorized domains') && (
                  <a
                    href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs font-medium text-teal-800 underline underline-offset-2"
                  >
                    Open Firebase Authorized Domains →
                  </a>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="w-full min-h-[44px] px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors flex items-center justify-center gap-2.5"
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span>{signingIn ? 'Signing in...' : 'Sign in with Google to Sync Fleet'}</span>
              </button>

              {isTopLevelWindow && (
                <button
                  type="button"
                  onClick={handleRedirectSignIn}
                  disabled={signingIn}
                  className="w-full py-1.5 text-xs font-medium text-slate-600 hover:text-teal-700 transition-colors"
                >
                  Popup blocked by browser? Continue with full-page redirect
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-1.5 text-xs text-slate-500">
              <p>
                <span className="font-semibold text-slate-700">Branch 1:</span> Bharatpur-10,
                Balmandir Road (Nearby Aroma College)
              </p>
              <p>
                <span className="font-semibold text-slate-700">Branch 2:</span> Gaindakot-4,
                Congress Chowk, Nawalpur (Bigmart Aagadi)
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const pageTitle =
    activeTab === 'fleet'
      ? 'Fleet Overview'
      : activeTab === 'active'
      ? 'Active Trips & Bookings'
      : activeTab === 'customers'
      ? 'Customers & Repeat History'
      : 'Rental Ledger';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation (256px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/logo_29b93353.PNG"
              alt="Bharatpur Bike & Car Rental"
              className="w-11 h-11 object-contain shrink-0"
            />
            <span className="text-[13px] font-bold leading-tight tracking-tight text-slate-900">
              Bharatpur Bike &amp; Car Rental
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="p-1.5 text-slate-500 hover:text-slate-800 lg:hidden shrink-0"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1 flex-1" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => {
              setActiveTab('fleet');
              setMobileNavOpen(false);
            }}
            className={`w-full min-h-[42px] px-3 py-2 rounded-md text-sm font-medium flex items-center justify-between transition-colors ${
              activeTab === 'fleet'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Car className="w-4 h-4 shrink-0" />
              <span>Fleet Overview</span>
            </span>
            <span
              className={`text-xs font-mono tabular-nums ${
                activeTab === 'fleet' ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              {metrics.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('active');
              setMobileNavOpen(false);
            }}
            className={`w-full min-h-[42px] px-3 py-2 rounded-md text-sm font-medium flex items-center justify-between transition-colors ${
              activeTab === 'active'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <CalendarClock className="w-4 h-4 shrink-0" />
              <span>Active Trips</span>
            </span>
            <span
              className={`text-xs font-mono tabular-nums ${
                activeTab === 'active' ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              {metrics.rented + metrics.booked}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('customers');
              setMobileNavOpen(false);
            }}
            className={`w-full min-h-[42px] px-3 py-2 rounded-md text-sm font-medium flex items-center justify-between transition-colors ${
              activeTab === 'customers'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Users className="w-4 h-4 shrink-0" />
              <span>Customers</span>
            </span>
            <span
              className={`text-xs font-mono tabular-nums ${
                activeTab === 'customers' ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              {customerProfiles.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('ledger');
              setMobileNavOpen(false);
            }}
            className={`w-full min-h-[42px] px-3 py-2 rounded-md text-sm font-medium flex items-center justify-between transition-colors ${
              activeTab === 'ledger'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <ClipboardList className="w-4 h-4 shrink-0" />
              <span>Rental Ledger</span>
            </span>
            <span
              className={`text-xs font-mono tabular-nums ${
                activeTab === 'ledger' ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              {history.length}
            </span>
          </button>

          {/* Fleet Breakdown Summary */}
          <div className="pt-6 px-3">
            <p className="text-xs font-semibold text-slate-400 tracking-wide mb-3">
              Fleet Mix
            </p>
            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <dt>Motorcycles</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {metrics.bikes}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Scooters</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {metrics.scooties}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Cars &amp; SUVs</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {metrics.cars}
                </dd>
              </div>
            </dl>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2.5">
          <div>
            <p className="text-xs font-semibold text-slate-800">Bharatpur Bike &amp; Car Rental</p>
            <p className="text-xs text-slate-500 mt-0.5">Drive More, Spend Less</p>
          </div>
          <div className="space-y-1.5 text-[11px] leading-snug text-slate-500 pt-1 border-t border-slate-100">
            <p>
              <span className="font-medium text-slate-700">Branch 1:</span> Bharatpur-10, Balmandir
              Road (Nearby Aroma College)
            </p>
            <p>
              <span className="font-medium text-slate-700">Branch 2:</span> Gaindakot-4, Congress
              Chowk, Nawalpur (Bigmart Aagadi)
            </p>
          </div>
          <div className="pt-1.5 border-t border-slate-100 space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  syncLive ? 'bg-emerald-600' : 'bg-amber-500'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">
                {syncLive ? 'Cloud Real-Time Sync' : 'Connecting Sync...'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate" title={user.email || ''}>
              {user.email}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTeamModalOpen(true)}
                className="flex-1 min-h-[32px] px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap"
              >
                Staff Sync
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[32px] px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-rose-700 bg-white border border-slate-200 hover:border-rose-200 rounded inline-flex items-center gap-1 transition-colors shrink-0"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb/Logo on Left, Live Nepali Date & Time, Primary Action on Right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <img
              src="/assets/aistudio/logo_29b93353.PNG"
              alt="Bharatpur Bike & Car Rental"
              className="w-9 h-9 object-contain shrink-0 lg:hidden"
            />
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Operations
              </span>
              <span className="text-slate-400 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3 text-xs text-slate-600 whitespace-nowrap shrink-0">
            <span className="font-semibold text-slate-900">{nepaliNow.formattedFull}</span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <span>
              {nepaliNow.weekdayEn} ({nepaliNow.weekdayNp})
            </span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <time
              dateTime={nepaliNow.formattedIso}
              className="font-mono font-semibold text-teal-800 tabular-nums"
            >
              {nepaliNow.timeFormatted} NST
            </time>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={openAddVehicle}
              className="min-h-[40px] px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-md inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Add Vehicle</span>
            </button>
          </div>
        </header>

        {/* Compact Mobile Nepali Date & Time Bar */}
        <div className="md:hidden bg-slate-100 border-b border-slate-200 px-4 py-1.5 flex items-center justify-between text-xs text-slate-700">
          <span className="font-medium truncate">
            {nepaliNow.formattedFull} · {nepaliNow.weekdayEn}
          </span>
          <time className="font-mono font-semibold text-teal-800 tabular-nums shrink-0 ml-2">
            {nepaliNow.timeFormatted} NST
          </time>
        </div>

        {/* Main Scrollable Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1400px] w-full mx-auto space-y-6">
          {/* Action Feedback Banner */}
          {notice && (
            <div
              role="status"
              className={`px-4 py-3 rounded-md border text-sm flex items-center justify-between gap-3 ${
                notice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="p-1 text-current opacity-70 hover:opacity-100"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* KPI Strip */}
          <section
            aria-label="Fleet summary metrics"
            className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
          >
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Total Fleet</p>
              <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
                {metrics.total} Vehicles
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {metrics.bikes} Bikes · {metrics.scooties} Scooty · {metrics.cars} Cars
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Ready for Dispatch</p>
              <p className="mt-1.5 text-2xl font-semibold text-emerald-700 tabular-nums">
                {metrics.available} Available
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {metrics.total > 0
                  ? `${Math.round(((metrics.rented + metrics.booked) / metrics.total) * 100)}% fleet committed`
                  : 'No vehicles added'}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Active &amp; Reserved</p>
              <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
                {metrics.rented + metrics.booked} Committed
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {metrics.rented} Rented Out · {metrics.booked} Booked
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Collected Revenue</p>
              <p className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {formatNPR(metrics.collectedRevenue)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Across {history.length} ledger records
              </p>
            </div>
          </section>

          {/* Workspace Toolbar */}
          <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search model, plate, customer, or phone..."
                  aria-label="Search fleet and records"
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              {activeTab !== 'customers' && (
                <div
                  className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200"
                  role="group"
                  aria-label="Filter by vehicle category"
                >
                  {(['all', 'bike', 'scooty', 'car'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        categoryFilter === cat
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat === 'all' ? 'All Types' : getCategoryLabel(cat)}
                    </button>
                  ))}
                </div>
              )}

              {activeTab === 'customers' && (
                <div
                  className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200"
                  role="group"
                  aria-label="Filter customers"
                >
                  <button
                    type="button"
                    onClick={() => setCustomerRepeatFilter('all')}
                    className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      customerRepeatFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Customers ({customerProfiles.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerRepeatFilter('repeat')}
                    className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      customerRepeatFilter === 'repeat'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Repeat Customers ({repeatCustomerCount})
                  </button>
                </div>
              )}

              {activeTab === 'fleet' && (
                <div
                  className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200"
                  role="group"
                  aria-label="Filter by status"
                >
                  {(['all', 'available', 'rented', 'booked'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        statusFilter === st
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st === 'all'
                        ? 'All Status'
                        : st === 'available'
                        ? 'Available'
                        : st === 'rented'
                        ? 'Rented'
                        : 'Booked'}
                    </button>
                  ))}
                </div>
              )}

              {activeTab === 'ledger' && (
                <div
                  className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200"
                  role="group"
                  aria-label="Filter ledger by status"
                >
                  {(['all', 'rented', 'booked', 'completed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setLedgerStatusFilter(st)}
                      className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        ledgerStatusFilter === st
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st === 'all'
                        ? 'All Records'
                        : st === 'rented'
                        ? 'Rented'
                        : st === 'booked'
                        ? 'Booked'
                        : 'Completed'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {activeTab === 'fleet' && (
              <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200 self-start md:self-auto">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === 'grid'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === 'table'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Table</span>
                </button>
              </div>
            )}

            {activeTab === 'ledger' && (
              <button
                type="button"
                onClick={() => exportHistoryToCsv(filteredHistory)}
                disabled={filteredHistory.length === 0}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            )}
          </section>

          {/* Loading Skeleton */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-slate-200" />
                  <div className="p-5 space-y-3">
                    <div className="h-5 w-2/3 bg-slate-200 rounded" />
                    <div className="h-4 w-1/2 bg-slate-100 rounded" />
                    <div className="h-10 w-full bg-slate-100 rounded mt-4" />
                  </div>
                </div>
              ))}
            </div>
          ) : activeTab === 'fleet' ? (
            /* FLEET OVERVIEW */
            filteredVehicles.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
                <Bike className="w-10 h-10 text-slate-300 mx-auto" />
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  {vehicles.length === 0 ? 'Your cloud fleet is ready' : 'No matching vehicles found'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {vehicles.length === 0
                    ? 'Add your first vehicle or load the sample Bharatpur & Gaindakot fleet to sync across all your devices.'
                    : 'Adjust your search or category filter, or add a new vehicle to your fleet.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={openAddVehicle}
                    className="min-h-[40px] px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-md inline-flex items-center gap-2 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add First Vehicle</span>
                  </button>
                  {vehicles.length === 0 && !sampleSeeded && (
                    <button
                      type="button"
                      onClick={handleLoadSampleFleet}
                      disabled={seedingBusy}
                      className="min-h-[40px] px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-md inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                    >
                      <Sparkles className="w-4 h-4 text-teal-700" />
                      <span>{seedingBusy ? 'Loading Sample Fleet...' : 'Load Sample Bharatpur Fleet'}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredVehicles.map((v) => {
                  const statusMeta = getStatusMeta(v.status);
                  const cr = v.current_rental;
                  return (
                    <article
                      key={v.id}
                      className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] w-full bg-slate-100 border-b border-slate-200 overflow-hidden">
                        <VehicleImage
                          src={v.photo}
                          alt={v.name}
                          category={v.category}
                          className="w-full h-full"
                        />
                      </div>

                      <div className="p-5 flex-1 flex flex-col">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h2 className="text-base font-semibold text-slate-900 truncate">
                              {v.name}
                            </h2>
                            <p className="mt-0.5 text-xs font-mono text-slate-500 tracking-wide">
                              {v.plate_number}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${statusMeta.textClass}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`}
                              aria-hidden="true"
                            />
                            <span>{statusMeta.label}</span>
                          </span>
                        </div>

                        <div className="mt-3 flex items-center gap-2 text-xs text-slate-600 tabular-nums">
                          <span>{getCategoryLabel(v.category)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-medium text-slate-900">
                            {formatNPR(v.rate_per_day)}/day
                          </span>
                          {cr?.rental_branch && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{cr.rental_branch}</span>
                            </>
                          )}
                        </div>

                        {cr ? (
                          (() => {
                            const custProfile = findCustomerProfile(customerProfiles, {
                              name: cr.customer_name,
                              phone: cr.phone1,
                            });
                            return (
                              <div className="mt-4 pt-3.5 border-t border-slate-100 text-xs space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCustomerHistoryByQuery({
                                        name: cr.customer_name,
                                        phone: cr.phone1,
                                      })
                                    }
                                    className="font-medium text-slate-900 hover:text-teal-700 hover:underline underline-offset-2 truncate text-left"
                                  >
                                    {cr.customer_name}
                                    {custProfile?.isRepeat && (
                                      <span className="ml-1.5 font-normal text-teal-700">
                                        · Repeat ({custProfile.totalRentals} trips)
                                      </span>
                                    )}
                                  </button>
                                  <span className="font-mono text-slate-500 tabular-nums shrink-0">
                                    {cr.phone1}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 text-slate-500 tabular-nums">
                                  <span className="font-mono">
                                    {cr.start_date_bs} → {cr.expected_return_date_bs || 'Open'} BS
                                  </span>
                                  <span>
                                    {cr.total_days}d · Adv {formatNPR(cr.advance_amount)}
                                  </span>
                                </div>
                              </div>
                            );
                          })()
                        ) : (
                          <div className="mt-4 pt-3.5 border-t border-slate-100 text-xs text-slate-400">
                            Ready at Bharatpur-10 / Gaindakot-4 hub for dispatch or booking.
                          </div>
                        )}

                        <div className="mt-auto pt-4 flex items-center gap-2">
                          {v.status === 'available' ? (
                            <button
                              type="button"
                              onClick={() => openRentModal(v, 'rented')}
                              className="flex-1 min-h-[40px] px-3 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
                            >
                              Rent / Book
                            </button>
                          ) : v.status === 'booked' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openRentModal(v, 'rented')}
                                className="flex-1 min-h-[40px] px-3 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                              >
                                Confirm Pickup
                              </button>
                              <button
                                type="button"
                                onClick={() => openReturnModal(v)}
                                className="min-h-[40px] px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                              >
                                Close
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openReturnModal(v)}
                              className="flex-1 min-h-[40px] px-3 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                            >
                              Process Return
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openEditVehicle(v)}
                            className="min-h-[40px] min-w-[40px] p-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-md flex items-center justify-center transition-colors shrink-0"
                            aria-label={`Edit ${v.name}`}
                            title="Edit vehicle"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          {v.status === 'available' && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  type: 'vehicle',
                                  id: v.id,
                                  title: 'Remove Vehicle',
                                  message: `Delete ${v.name} (${v.plate_number}) from the fleet? Historical rental records will remain in your ledger.`,
                                })
                              }
                              className="min-h-[40px] min-w-[40px] p-2 text-slate-500 hover:text-rose-700 bg-white border border-slate-200 hover:border-rose-200 rounded-md flex items-center justify-center transition-colors shrink-0"
                              aria-label={`Delete ${v.name}`}
                              title="Remove vehicle"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              /* FLEET TABLE VIEW */
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Vehicle</th>
                        <th className="py-3 px-4">Plate Number</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4 text-right">Daily Rate</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Current Customer</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {filteredVehicles.map((v) => {
                        const statusMeta = getStatusMeta(v.status);
                        const cr = v.current_rental;
                        return (
                          <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-2.5 px-4">
                              <div className="flex items-center gap-3">
                                <VehicleImage
                                  src={v.photo}
                                  alt={v.name}
                                  category={v.category}
                                  className="w-12 h-9 rounded border border-slate-200 shrink-0"
                                />
                                <span className="font-medium text-slate-900 whitespace-nowrap">
                                  {v.name}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                              {v.plate_number}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                              {getCategoryLabel(v.category)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                              {formatNPR(v.rate_per_day)}
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap">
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
                            <td className="py-2.5 px-4 text-xs text-slate-600">
                              {cr ? (
                                (() => {
                                  const custProfile = findCustomerProfile(customerProfiles, {
                                    name: cr.customer_name,
                                    phone: cr.phone1,
                                  });
                                  return (
                                    <div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openCustomerHistoryByQuery({
                                            name: cr.customer_name,
                                            phone: cr.phone1,
                                          })
                                        }
                                        className="font-medium text-slate-900 hover:text-teal-700 hover:underline underline-offset-2 text-left"
                                      >
                                        {cr.customer_name}
                                        {custProfile?.isRepeat && (
                                          <span className="ml-1.5 font-normal text-teal-700">
                                            · Repeat ({custProfile.totalRentals} trips)
                                          </span>
                                        )}
                                      </button>
                                      <p className="font-mono text-slate-500">
                                        {cr.phone1} · Due {cr.expected_return_date_bs || 'Open'}
                                      </p>
                                    </div>
                                  );
                                })()
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                {v.status === 'available' ? (
                                  <button
                                    type="button"
                                    onClick={() => openRentModal(v, 'rented')}
                                    className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded transition-colors"
                                  >
                                    Rent / Book
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openReturnModal(v)}
                                    className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded transition-colors"
                                  >
                                    Process Return
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openEditVehicle(v)}
                                  className="p-1.5 text-slate-500 hover:text-slate-900"
                                  aria-label={`Edit ${v.name}`}
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          ) : activeTab === 'active' ? (
            /* ACTIVE TRIPS & BOOKINGS VIEW */
            activeTripVehicles.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
                <CalendarClock className="w-10 h-10 text-slate-300 mx-auto" />
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  No active trips or bookings
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  All matching vehicles are currently available in the Bharatpur fleet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('fleet')}
                  className="mt-5 min-h-[40px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-md transition-colors"
                >
                  Dispatch a Vehicle
                </button>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                {activeTripVehicles.map((v) => {
                  const cr = v.current_rental;
                  const statusMeta = getStatusMeta(v.status);
                  const phones = cr
                    ? formatPhones(cr.phone1, cr.phone2, cr.phone3, cr.phone4)
                    : [];
                  const days = Number(cr?.total_days) || 1;
                  const estTotal = days * (v.rate_per_day || 0);
                  const adv = Number(cr?.advance_amount) || 0;
                  const due = Math.max(0, estTotal - adv);

                  return (
                    <div
                      key={v.id}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <VehicleImage
                          src={v.photo}
                          alt={v.name}
                          category={v.category}
                          className="w-24 h-18 rounded-md border border-slate-200 shrink-0 hidden sm:block"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h2 className="text-base font-semibold text-slate-900">{v.name}</h2>
                            <span className="text-xs font-mono text-slate-500">
                              {v.plate_number}
                            </span>
                            <span
                              className={`text-xs font-semibold inline-flex items-center gap-1.5 ${statusMeta.textClass}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`}
                                aria-hidden="true"
                              />
                              <span>{statusMeta.label}</span>
                            </span>
                          </div>

                          {cr && (() => {
                            const custProfile = findCustomerProfile(customerProfiles, {
                              name: cr.customer_name,
                              phone: cr.phone1,
                            });
                            return (
                              <>
                                <p className="text-sm text-slate-700">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCustomerHistoryByQuery({
                                        name: cr.customer_name,
                                        phone: cr.phone1,
                                      })
                                    }
                                    className="font-medium text-slate-900 hover:text-teal-700 hover:underline underline-offset-2 text-left"
                                  >
                                    {cr.customer_name}
                                  </button>
                                  {custProfile?.isRepeat && (
                                    <span className="text-xs font-medium text-teal-700">
                                      {' '}
                                      · Repeat Customer ({custProfile.totalRentals} trips)
                                    </span>
                                  )}
                                  {cr.rental_branch && (
                                    <span className="text-slate-500"> · {cr.rental_branch}</span>
                                  )}
                                </p>
                                <p className="text-xs font-mono text-slate-600">
                                  {phones.length > 0 ? phones.join(' · ') : 'No phone recorded'}
                                </p>
                                <p className="text-xs text-slate-500 tabular-nums">
                                  <span className="font-mono">
                                    {cr.start_date_bs} → {cr.expected_return_date_bs || 'Open'} BS
                                  </span>
                                  <span className="mx-1.5" aria-hidden="true">·</span>
                                  <span>
                                    {days} {days === 1 ? 'day' : 'days'} @ {formatNPR(v.rate_per_day)}
                                    /day
                                  </span>
                                  {cr.notes && (
                                    <>
                                      <span className="mx-1.5" aria-hidden="true">·</span>
                                      <span className="text-slate-600">{cr.notes}</span>
                                    </>
                                  )}
                                </p>
                              </>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0">
                        <div className="text-left lg:text-right tabular-nums">
                          <p className="text-xs text-slate-500">
                            Est. Total {formatNPR(estTotal)} · Adv {formatNPR(adv)}
                          </p>
                          <p className="text-sm font-semibold font-mono text-slate-900">
                            Balance Due: {formatNPR(due)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {v.status === 'booked' && (
                            <button
                              type="button"
                              onClick={() => openRentModal(v, 'rented')}
                              className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                            >
                              Start Rental
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openReturnModal(v)}
                            className="min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                          >
                            Complete Return
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : activeTab === 'customers' ? (
            /* CUSTOMERS & REPEAT HISTORY VIEW */
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              {filteredCustomers.length === 0 ? (
                <div className="p-12 text-center">
                  <Users className="w-10 h-10 text-slate-300 mx-auto" />
                  <h2 className="mt-3 text-base font-semibold text-slate-900">
                    No matching customers found
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Customers are automatically profiled from every rental and booking record.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Contact Numbers</th>
                        <th className="py-3 px-4 text-right">Trips</th>
                        <th className="py-3 px-4 text-right">Total Days</th>
                        <th className="py-3 px-4 text-right">Total Paid</th>
                        <th className="py-3 px-4">Vehicles Rented</th>
                        <th className="py-3 px-4">Latest Trip</th>
                        <th className="py-3 px-4 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {filteredCustomers.map((cust) => (
                        <tr key={cust.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomer(cust)}
                              className="font-medium text-slate-900 hover:text-teal-700 hover:underline underline-offset-2 text-left whitespace-nowrap"
                            >
                              {cust.displayName}
                            </button>
                            <p className="text-xs mt-0.5 whitespace-nowrap">
                              {cust.isRepeat ? (
                                <span className="font-medium text-teal-700">
                                  Repeat Customer · {cust.completedCount} done,{' '}
                                  {cust.activeCount + cust.bookedCount} open
                                </span>
                              ) : (
                                <span className="text-slate-500">First-time · 1 record</span>
                              )}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-600">
                            {cust.phones.length > 0 ? cust.phones.join(' · ') : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                            {cust.totalRentals}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {cust.totalDays}d
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                            {formatNPR(cust.totalPaid)}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 max-w-[260px] truncate">
                            {cust.vehiclesUsed.join(', ')}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                            <p className="text-slate-800">{cust.lastVehicleName}</p>
                            <p className="font-mono text-slate-500">{cust.lastRentalDateBs || '—'} BS</p>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomer(cust)}
                              className="min-h-[34px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
                            >
                              View Everything
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            /* RENTAL LEDGER VIEW */
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              {filteredHistory.length === 0 ? (
                <div className="p-12 text-center">
                  <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
                  <h2 className="mt-3 text-base font-semibold text-slate-900">
                    No ledger records match
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Rentals and bookings are automatically logged here as soon as a vehicle is dispatched.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Customer &amp; Phones</th>
                        <th className="py-3 px-4">Vehicle</th>
                        <th className="py-3 px-4">BS Dates</th>
                        <th className="py-3 px-4 text-right">Days</th>
                        <th className="py-3 px-4 text-right">Advance</th>
                        <th className="py-3 px-4 text-right">Paid</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Notes</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {filteredHistory.map((h) => {
                        const statusMeta = getStatusMeta(h.status);
                        const phones = formatPhones(h.phone1, h.phone2, h.phone3, h.phone4);
                        const custProfile = findCustomerProfile(customerProfiles, {
                          name: h.customer_name,
                          phone: h.phone1,
                        });
                        return (
                          <tr key={h.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() =>
                                  openCustomerHistoryByQuery({
                                    name: h.customer_name,
                                    phone: h.phone1,
                                  })
                                }
                                className="font-medium text-slate-900 hover:text-teal-700 hover:underline underline-offset-2 text-left whitespace-nowrap"
                              >
                                {h.customer_name || 'Customer'}
                                {custProfile?.isRepeat && (
                                  <span className="ml-1.5 text-xs font-medium text-teal-700">
                                    · {custProfile.totalRentals} trips
                                  </span>
                                )}
                              </button>
                              <p className="text-xs font-mono text-slate-500 mt-0.5">
                                {phones.length > 0 ? phones.join(' · ') : '—'}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900 whitespace-nowrap">
                                {h.vehicle_name}
                              </p>
                              <p className="text-xs font-mono text-slate-500 mt-0.5 whitespace-nowrap">
                                {h.vehicle_plate} · {getCategoryLabel(h.vehicle_category)}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                              <span>{h.start_date_bs || '—'}</span>
                              <span className="mx-1 text-slate-400">→</span>
                              <span>
                                {h.return_date_bs || h.expected_return_date_bs || 'Open'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                              {h.total_days}d
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                              {formatNPR(h.advance_amount)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                              {formatNPR(h.amount_paid)}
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
                            <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                              {h.notes || (h.rental_branch ? h.rental_branch : '—')}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    open: true,
                                    type: 'history',
                                    id: h.id,
                                    title: 'Delete Ledger Record',
                                    message: `Permanently remove the rental ledger entry for ${h.customer_name} (${h.vehicle_name})?`,
                                  })
                                }
                                className="p-1.5 text-slate-400 hover:text-rose-700 rounded transition-colors"
                                aria-label={`Delete record for ${h.customer_name}`}
                                title="Delete record"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      <VehicleFormModal
        open={vehicleModalOpen}
        vehicle={editingVehicle}
        onClose={() => setVehicleModalOpen(false)}
        onSave={handleSaveVehicle}
      />

      <RentBookModal
        open={rentModalOpen}
        vehicle={rentTargetVehicle}
        initialAction={rentInitialAction}
        customerProfiles={customerProfiles}
        onInspectCustomer={(customer) => setSelectedCustomer(customer)}
        onClose={() => setRentModalOpen(false)}
        onSubmit={handleRentOrBook}
      />

      <ReturnModal
        open={returnModalOpen}
        vehicle={returnTargetVehicle}
        onClose={() => setReturnModalOpen(false)}
        onSubmit={handleReturnVehicle}
      />

      <CustomerHistoryModal
        open={Boolean(selectedCustomer)}
        customer={selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
      />

      <TeamAccessModal
        open={teamModalOpen}
        currentUid={user.uid}
        currentEmail={user.email || ''}
        workspaceOwnerId={workspaceOwnerId}
        onClose={() => setTeamModalOpen(false)}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        busy={deleteBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
