/**
 * Security TDD Specification Tests for Record Wall Firestore Rules.
 * Run with @firebase/rules-unit-testing against the Firestore emulator.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Identity spoofing on album create',
    path: '/users/attacker/albums/a1',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Shadow field injection on album create',
    path: '/users/owner/albums/a1',
    op: 'create',
    payload: { isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Non-zero initial songCount on album create',
    path: '/users/owner/albums/a1',
    op: 'create',
    payload: { songCount: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Delete non-empty album (songCount > 0)',
    path: '/users/owner/albums/a1',
    op: 'delete',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Unverified email write',
    path: '/users/owner/albums/a1',
    op: 'create',
    auth: { uid: 'owner', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Cross-user list songs',
    path: '/users/victim/songs',
    op: 'list',
    auth: { uid: 'attacker', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Duplicate YouTube link overwrite attempt',
    path: '/users/owner/songs/f6S8R4DfIDY',
    op: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Mismatched songId vs youtubeId',
    path: '/users/owner/songs/bad_id',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Orphaned song creation (missing parent album)',
    path: '/users/owner/songs/f6S8R4DfIDY',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Non-atomic song create (songCount not incremented)',
    path: '/users/owner/songs/f6S8R4DfIDY',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Value poisoning on song update (invalid title length / liked type)',
    path: '/users/owner/songs/f6S8R4DfIDY',
    op: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Client-spoofed timestamp on create/update',
    path: '/users/owner/albums/a1',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
] as const;
