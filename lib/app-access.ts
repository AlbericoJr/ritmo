// The app shell (sidebar/menu and habit content) is only rendered after an
// authenticated session is known, or after the visitor explicitly chooses
// the demonstration. While Supabase is still resolving a saved session the
// neutral loading skeleton stays on screen, so neither the menu nor the
// signed-out entry screen flashes first. MFA and password recovery are
// treated as entry states: the session exists, but access is not complete.
export type AppAccess = 'loading' | 'entry' | 'app';

export function resolveAppAccess({
  authResolved,
  hasUser,
  demoEntered,
  mfaRequired = false,
  passwordRecovery = false,
}: {
  authResolved: boolean;
  hasUser: boolean;
  demoEntered: boolean;
  mfaRequired?: boolean;
  passwordRecovery?: boolean;
}): AppAccess {
  if (!authResolved) return 'loading';
  if (mfaRequired || passwordRecovery) return 'entry';
  return hasUser || demoEntered ? 'app' : 'entry';
}
