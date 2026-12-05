# Security Specification & Payload-First TDD — Bharatpur Bike & Car Rental

## 1. Data Invariants
1. **Authentication & Verification**: All reads and writes to `/vehicles`, `/rentals`, `/staff`, `/admins`, and `/shop_meta` require an authenticated Firebase user with `request.auth.token.email_verified == true`. Unauthenticated or unverified requests are rejected.
2. **Owner & Workspace Isolation (PII Protection)**: Both `/vehicles` (via `current_rental`) and `/rentals` store customer PII (`customer_name`, `phone1..phone4`). Access (`get`, `list`, `create`, `update`, `delete`) is restricted strictly to:
   - The `ownerId` (`request.auth.uid == ownerId`),
   - A verified staff member in `/staff/{request.auth.uid}` whose `shopOwnerId == ownerId`, or
   - The verified shop admin (`subediglobal2270@gmail.com` with `email_verified == true`, or `/admins/{uid}`).
3. **Referential & Batch Atomicity**:
   - A `/rentals/{rentalId}` document cannot exist without a valid parent `/vehicles/{vehicle_id}` belonging to the same `ownerId` (`existsAfter` + `getAfter`).
   - Dispatching or booking a vehicle MUST atomically update `/vehicles/{vehicleId}` (`status`, `current_rental`) and create/update `/rentals/{history_id}` in the same write batch (`existsAfter` / `getAfter` invariants).
   - Completing a vehicle return MUST atomically mark `/vehicles/{vehicleId}` as `available` (`current_rental == null`) and transition `/rentals/{rentalId}` to `status: 'completed'`.
4. **Immutability & Server Timestamps**:
   - `ownerId` and `createdAt` are immutable after creation; `vehicle_id` on `/rentals` is immutable after creation.
   - `createdAt == request.time` on `create`; `updatedAt == request.time` on both `create` and `update`.
5. **Terminal State Lock**:
   - Once a `/rentals/{rentalId}` document reaches `status == 'completed'`, non-admin users cannot update it again (`existing().status != 'completed' || isAdmin()`).
6. **Size & Type Guards (Denial-of-Wallet Prevention)**:
   - All document IDs match `^[a-zA-Z0-9_\-]+$` with length `1..128`.
   - Every string field enforces strict `.size()` caps (`photo <= 200000` chars, `notes <= 1000`, `phone1..4 <= 30`, `name <= 120`).
   - Strict `keys().hasAll(...)` and `keys().hasOnly(...)` block shadow/ghost fields on all creates and `affectedKeys().hasOnly(...)` on all updates.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Fleet Scrape (`list /vehicles`)**: Anonymous client attempts to list `/vehicles`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write (`create /vehicles/{id}`)**: Signed-in user with `email_verified: false` (even with spoofed admin email `subediglobal2270@gmail.com`) attempts to create a vehicle or read `/rentals`. Expected: `PERMISSION_DENIED`.
3. **Cross-Tenant PII Read (`get /rentals/{id}` & `list /rentals`)**: Verified User B attempts to `get` or `list` User A's rental containing customer phone numbers (`phone1..phone4`). Expected: `PERMISSION_DENIED`.
4. **Identity Spoofing (`create /vehicles/{id}`)**: User B creates a vehicle with `ownerId: "userA_uid"` to inject fleet records into User A's workspace. Expected: `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection (`create /vehicles/{id}`)**: User A includes an extra field `isVerifiedAdmin: true` in a vehicle create payload. Expected: `PERMISSION_DENIED`.
6. **ID Poisoning (`create /vehicles/{1.5KB_string}`)**: User A attempts to create a vehicle using a 500-character or `$bad/id` document ID. Expected: `PERMISSION_DENIED`.
7. **Timestamp Forgery (`create /vehicles/{id}`)**: User A submits a hardcoded `createdAt` or `updatedAt` ISO string or past `Timestamp` instead of `serverTimestamp()` (`request.time`). Expected: `PERMISSION_DENIED`.
8. **Orphaned Rental Write (`create /rentals/{id}`)**: User A creates a rental referencing a non-existent `vehicle_id` (`v_missing`) without a corresponding vehicle write in the batch. Expected: `PERMISSION_DENIED`.
9. **Sync Bypass / Broken Batch (`update /vehicles/{id}` to `rented` without rental doc)**: User A updates a vehicle status to `rented` with `current_rental.history_id: "ghost_hist"` without writing `/rentals/ghost_hist` in the same batch. Expected: `PERMISSION_DENIED`.
10. **Terminal State Tampering (`update /rentals/{id}`)**: Non-admin staff updates a `completed` rental record to alter `amount_paid` from `9000` to `100`. Expected: `PERMISSION_DENIED`.
11. **Immutable Owner Reassignment (`update /vehicles/{id}`)**: Non-admin updates `ownerId` on an existing vehicle to transfer ownership. Expected: `PERMISSION_DENIED`.
12. **Self-Assigned Privilege Escalation (`create /staff/{uid}` or `/admins/{uid}`)**: Non-admin user attempts to write their own `/admins/{uid}` or `/staff/{uid}` document to gain cross-shop access. Expected: `PERMISSION_DENIED`.
