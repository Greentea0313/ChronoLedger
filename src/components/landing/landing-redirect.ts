export const SUPABASE_AUTH_TOKEN_KEY_PATTERN = /^sb-.+-auth-token$/

/**
 * Determines whether the root landing page should immediately redirect to `/dashboard`
 * before painting (Tauri desktop runtime or an existing Supabase session key).
 */
export function shouldRedirectLandingToDashboard(
  win: Pick<Window, "localStorage"> & { __TAURI_INTERNALS__?: unknown },
): boolean {
  if ("__TAURI_INTERNALS__" in win) return true
  try {
    const storage = win.localStorage
    if (!storage) return false
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i)
      if (key && SUPABASE_AUTH_TOKEN_KEY_PATTERN.test(key)) {
        return true
      }
    }
  } catch {
    // Ignore storage access errors and keep the public landing page visible.
  }
  return false
}

/**
 * Static pre-paint inline script for `src/app/page.tsx`.
 * Must stay a fixed string so `scripts/inject-csp.mjs` hashes it cleanly into CSP.
 */
export const LANDING_REDIRECT_SCRIPT = `(function(){try{if("__TAURI_INTERNALS__"in window){window.location.replace("/dashboard");return;}var s=window.localStorage;if(s){for(var i=0;i<s.length;i++){var k=s.key(i);if(k&&/^sb-.+-auth-token$/.test(k)){window.location.replace("/dashboard");return;}}}}catch(e){}})();`
