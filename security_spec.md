# Security Specification — Record Wall Library

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every album and song lives under `/users/{userId}/...`. Only the authenticated, email-verified user whose `request.auth.uid == userId` may read, list, create, update, or delete their own documents.
2. **No Duplicate YouTube Links**: Each song document ID at `/users/{userId}/songs/{songId}` **must** equal its normalized 11-character `youtubeId`. Firestore `create` rejects existing IDs, making duplicate YouTube links impossible even if the client is bypassed.
3. **Referential Integrity**: A song cannot be created unless its referenced parent album `/users/{userId}/albums/{albumId}` exists and belongs to the same `userId`.
4. **Atomic Song Count Synchronization**: Creating a song requires `getAfter()` to confirm the parent album's `songCount` incremented by exactly `1`. Deleting a song requires `getAfter()` to confirm the parent album's `songCount` decremented by exactly `1`.
5. **Empty-Album Deletion Rule**: An album may **only** be deleted when `resource.data.songCount == 0`.
6. **Immutable Identity & Timestamps**: `ownerId`, `createdAt`, `slug` (on albums), and `youtubeId` (on songs) cannot be modified after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
7. **Strict Schema & Size Bounds**: No extra shadow keys allowed on `create`; only explicit action-based keys allowed via `affectedKeys().hasOnly(...)` on `update`; all strings and IDs strictly bounded.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Album Create**: `ownerId: "victim-uid"` under `/users/attacker-uid/albums/a1`.
2. **Shadow Field Injection on Album Create**: Extra field `isAdmin: true` in payload.
3. **Non-Zero Initial `songCount`**: Creating an album with `songCount: 5` to manipulate counters.
4. **Delete Non-Empty Album**: Issuing `delete` on `/users/{uid}/albums/a1` while `songCount == 2`.
5. **Unverified Email Write**: Writing with `request.auth.token.email_verified == false`.
6. **Cross-User Read/List**: User A attempting `get` or `list` on `/users/userB/songs`.
7. **Duplicate YouTube Link Bypass**: Calling `create` (or overwriting with `setDoc`) on `/users/{uid}/songs/f6S8R4DfIDY` with modified fields.
8. **Mismatched `songId` vs `youtubeId`**: Writing `youtubeId: "0LHzoW8weoY"` at doc ID `custom-id-123`.
9. **Orphaned Song Creation**: Creating a song whose `albumId` does not exist.
10. **Non-Atomic Song Create**: Creating a song without incrementing parent album `songCount` in the same batch/transaction.
11. **Value Poisoning on Update**: Updating `title` to a 500-character string or `liked` to `"yes"` (string instead of bool).
12. **Client-Spoofed Timestamp**: Creating/updating a song with `createdAt` / `updatedAt` set to a forged past/future timestamp instead of `request.time`.

## 3. Red Team Audit Outcome
- All 12 attack scenarios are explicitly blocked by `DRAFT_firestore.rules` (enforcing Master Gate, Validation Blueprints, Path Variable Hardening, Action-Based Updates, `songId == youtubeId`, `getAfter()` atomicity, `existing().songCount == 0` deletion lock, `email_verified == true`, and `request.time` integrity).
- No PII (`email`, `phone`, `address`) is stored inside Firestore documents.
