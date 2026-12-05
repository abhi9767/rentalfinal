import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, query, where, setDoc, updateDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import fs from 'node:fs';

let testEnv: RulesTestEnvironment;

const ADMIN_EMAIL = 'subediglobal2270@gmail.com';
const USER_A_UID = 'user_a_uid';
const USER_B_UID = 'user_b_uid';

function validVehiclePayload(ownerId: string, overrides: Record<string, unknown> = {}) {
  return {
    ownerId,
    name: 'Royal Enfield Classic 350',
    category: 'bike',
    plate_number: 'BA 03 PA 9901',
    photo: '/src/assets/images/vehicle_royal_enfield_1796440052407.jpg',
    rate_per_day: 2500,
    status: 'available',
    current_rental: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function validRentalPayload(ownerId: string, vehicleId: string, overrides: Record<string, unknown> = {}) {
  return {
    ownerId,
    vehicle_id: vehicleId,
    vehicle_name: 'Royal Enfield Classic 350',
    vehicle_plate: 'BA 03 PA 9901',
    vehicle_category: 'bike',
    customer_name: 'Bikash Thapa',
    phone1: '9845012345',
    phone2: '',
    phone3: '',
    phone4: '',
    start_date_bs: '2083-08-19',
    expected_return_date_bs: '2083-08-22',
    return_date_bs: '2083-08-22',
    total_days: 3,
    advance_amount: 2000,
    amount_paid: 2000,
    rental_branch: 'Bharatpur-10, Balmandir Road (Nearby Aroma College)',
    status: 'rented',
    notes: 'Original license kept',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

async function runDirtyDozenSuite() {
  testEnv = await initializeTestEnvironment({
    projectId: 'bharatpur-rental-security-test',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
  });

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'vehicles', 'v_user_a'), validVehiclePayload(USER_A_UID));
    await setDoc(
      doc(db, 'rentals', 'r_user_a_done'),
      validRentalPayload(USER_A_UID, 'v_user_a', { status: 'completed', amount_paid: 9000 })
    );
  });

  // 1. Unauthenticated Fleet Scrape
  const anonDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDocs(collection(anonDb, 'vehicles')));

  // 2. Unverified Email Spoof Attack (spoofs admin email with email_verified: false)
  const spoofDb = testEnv
    .authenticatedContext('spoof_uid', { email: ADMIN_EMAIL, email_verified: false })
    .firestore();
  await assertFails(getDocs(collection(spoofDb, 'rentals')));
  await assertFails(setDoc(doc(spoofDb, 'vehicles', 'v_spoof'), validVehiclePayload('spoof_uid')));

  // 3. Cross-Tenant PII Read (User B tries to read User A rental with phone numbers)
  const userBDb = testEnv
    .authenticatedContext(USER_B_UID, { email: 'b@example.com', email_verified: true })
    .firestore();
  await assertFails(getDoc(doc(userBDb, 'rentals', 'r_user_a_done')));
  await assertFails(getDocs(query(collection(userBDb, 'rentals'), where('ownerId', '==', USER_A_UID))));

  // 4. Identity Spoofing (User B creates vehicle claiming ownerId = USER_A_UID)
  await assertFails(setDoc(doc(userBDb, 'vehicles', 'v_forged_owner'), validVehiclePayload(USER_A_UID)));

  // 5. Shadow / Ghost Field Injection
  const userADb = testEnv
    .authenticatedContext(USER_A_UID, { email: 'a@example.com', email_verified: true })
    .firestore();
  await assertFails(
    setDoc(
      doc(userADb, 'vehicles', 'v_shadow'),
      validVehiclePayload(USER_A_UID, { isVerifiedAdmin: true })
    )
  );

  // 6. ID Poisoning (over-length document ID)
  const badId = 'a'.repeat(300);
  await assertFails(setDoc(doc(userADb, 'vehicles', badId), validVehiclePayload(USER_A_UID)));

  // 7. Timestamp Forgery
  await assertFails(
    setDoc(
      doc(userADb, 'vehicles', 'v_bad_time'),
      validVehiclePayload(USER_A_UID, { createdAt: '2026-01-01T00:00:00Z' })
    )
  );

  // 8. Orphaned Rental Write (missing vehicle_id)
  await assertFails(
    setDoc(doc(userADb, 'rentals', 'r_orphan'), validRentalPayload(USER_A_UID, 'v_missing'))
  );

  // 9. Sync Bypass (vehicle set to rented without atomic rental doc)
  await assertFails(
    updateDoc(doc(userADb, 'vehicles', 'v_user_a'), {
      status: 'rented',
      current_rental: {
        history_id: 'r_nonexistent',
        customer_name: 'Ghost Rider',
        phone1: '9800000000',
        phone2: '',
        phone3: '',
        phone4: '',
        start_date_bs: '2083-08-19',
        expected_return_date_bs: '2083-08-20',
        total_days: 1,
        status: 'rented',
        advance_amount: 0,
        rental_branch: '',
        notes: '',
        created_at: new Date().toISOString(),
      },
      updatedAt: serverTimestamp(),
    })
  );

  // 10. Terminal State Tampering (non-admin alters completed rental)
  await assertFails(
    updateDoc(doc(userADb, 'rentals', 'r_user_a_done'), {
      amount_paid: 100,
      updatedAt: serverTimestamp(),
    })
  );

  // 11. Immutable Owner Reassignment
  await assertFails(
    updateDoc(doc(userADb, 'vehicles', 'v_user_a'), {
      ownerId: USER_B_UID,
      updatedAt: serverTimestamp(),
    })
  );

  // 12. Self-Assigned Privilege Escalation
  await assertFails(
    setDoc(doc(userBDb, 'admins', USER_B_UID), {
      uid: USER_B_UID,
      createdAt: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(userBDb, 'staff', USER_B_UID), {
      uid: USER_B_UID,
      shopOwnerId: USER_A_UID,
      displayName: 'Rogue Staff',
      branch: 'Bharatpur-10',
      addedBy: USER_B_UID,
      createdAt: serverTimestamp(),
    })
  );

  // Valid Atomic Dispatch Batch sanity check (should SUCCEED)
  const batch = writeBatch(userADb);
  batch.update(doc(userADb, 'vehicles', 'v_user_a'), {
    status: 'rented',
    current_rental: {
      history_id: 'r_valid_trip',
      customer_name: 'Bikash Thapa',
      phone1: '9845012345',
      phone2: '',
      phone3: '',
      phone4: '',
      start_date_bs: '2083-08-19',
      expected_return_date_bs: '2083-08-22',
      total_days: 3,
      status: 'rented',
      advance_amount: 2000,
      rental_branch: 'Bharatpur-10, Balmandir Road (Nearby Aroma College)',
      notes: 'Original license kept',
      created_at: '2026-12-04T00:00:00Z',
    },
    updatedAt: serverTimestamp(),
  });
  batch.set(
    doc(userADb, 'rentals', 'r_valid_trip'),
    validRentalPayload(USER_A_UID, 'v_user_a')
  );
  await assertSucceeds(batch.commit());

  await testEnv.cleanup();
}

export { runDirtyDozenSuite };
