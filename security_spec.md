# Security Specification — Ger Planner & Finance

## 1. Data Invariants
1. **Strict Multi-User Isolation**: Every document in `/users/{userId}` and its subcollections (`accounts`, `categories`, `transactions`, `budgets`, `subscriptions`, `goals`, `loans`, `ventures`, `invoices`, `businessExpenses`, `plannerEvents`, `plannerTasks`, `plannerNotes`, `plannerHabits`) can only be read or written by the authenticated user whose `request.auth.uid == userId` and `data.uid == request.auth.uid`.
2. **Master Gate Integrity**: Subcollection writes require the parent `/users/{userId}` document to exist (or be created atomically in the same batch via `existsAfter`).
3. **Positive Transaction Amounts**: Every `Transaction` must have `amount > 0` and finite numeric bounds, and `type` in `['expense', 'income', 'transfer']`.
4. **Atomic Balance Sync**: Creating, updating, or deleting a `Transaction` must atomically include a write to the referenced `accountId` (and `toAccountId` for transfers) with `updatedAt == request.time`, verified via `existsAfter` and `getAfter`.
5. **Relational Integrity**: Every `Transaction` must reference an existing `accountId`. Every `Budget` must reference an existing `categoryId` and have `limit > 0`.
6. **Immutable Ownership & Creation Timestamps**: `uid` and `createdAt` can never change on update; `createdAt` and `updatedAt` must equal `request.time`.
7. **Shadow Field & Resource Exhaustion Prevention**: `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` on all document IDs, strict `.size()` limits on every string field, and bounded array size + index-0 type guards on `tags` (`<= 8`), `checklist` (`<= 20`), `blocks` (`<= 120`), and `completedDates` (`<= 90`).
8. **Planner Schema Hardening**:
   - `PlannerEvent`: strict `YYYY-MM-DD` date regex, `HH:MM` time regex when non-empty, allowlisted `calendar` and `repeat` enums, string length caps (`title <= 120`, `location <= 120`, `notes <= 1000`).
   - `PlannerTask`: allowlisted `status` (`todo`, `in_progress`, `done`) and `priority` (`low`, `medium`, `high`, `urgent`), bounded `tags <= 8` and `checklist <= 20`.
   - `PlannerNote`: allowlisted `folder` (`general`, `projects`, `meetings`, `journal`, `finance`, `wiki`), bounded `tags <= 8` and `blocks <= 120`.
   - `PlannerHabit`: `title <= 80`, `color <= 24`, `targetDaysPerWeek` integer `1..7`, bounded `completedDates <= 90` with `YYYY-MM-DD` format guard.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-Tenant Read/Write**: User B attempts to read or write `/users/userA/plannerNotes/note1` or `/users/userA/transactions/tx1`. Expected: `PERMISSION_DENIED`.
2. **UID Spoofing**: User A creates a `plannerEvent` at `/users/userA/plannerEvents/ev1` with `uid: "userB"`. Expected: `PERMISSION_DENIED`.
3. **Unauthenticated Write**: Unauthenticated request attempts to create a `plannerTask`. Expected: `PERMISSION_DENIED`.
4. **Zero or Negative Transaction Amount**: User A creates a transaction with `amount: 0` or `amount: -50`. Expected: `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User A creates a `plannerNote` or `budget` with an extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **ID Poisoning (1.5KB Document ID)**: User A creates a `plannerEvent` with ID `'a'.repeat(1500)`. Expected: `PERMISSION_DENIED`.
7. **Unbounded Array Resource Exhaustion**: User A creates a `plannerNote` with 200 blocks or a `plannerTask` with 50 tags. Expected: `PERMISSION_DENIED`.
8. **Invalid Array Element Type**: User A creates a `plannerTask` with `tags: [12345]`. Expected: `PERMISSION_DENIED`.
9. **Desynced Transaction Write (No Account Update)**: User A creates a transaction without updating the referenced account in the same atomic batch/transaction (`updatedAt != request.time`). Expected: `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: User A updates a `plannerTask` attempting to alter `createdAt` or `uid`. Expected: `PERMISSION_DENIED`.
11. **Backdated Server Timestamp**: User A creates a `plannerEvent` with a client-forged `createdAt` timestamp instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
12. **Blanket User List Scraping**: User A attempts `list` on `/users` collection to enumerate other users. Expected: `PERMISSION_DENIED`.
