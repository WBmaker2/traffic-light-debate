const FIREBASE_APP_SUFFIX = ".firebaseapp.com";
const SIGN_IN_PARAM = "signin";

/**
 * Browsers that separate storage by site lose the result of signInWithRedirect
 * when the app and the auth domain are on different sites. Firebase Hosting
 * serves the same app on both of its default domains, so continue on the auth
 * domain. Returns null when there is no need to move.
 */
export function getSameOriginSignInUrl(hostname: string, authDomain: string): string | null {
  if (!authDomain.endsWith(FIREBASE_APP_SUFFIX)) {
    return null;
  }

  const siteName = authDomain.slice(0, -FIREBASE_APP_SUFFIX.length);
  return hostname === `${siteName}.web.app`
    ? `https://${authDomain}/teacher?${SIGN_IN_PARAM}=redirect`
    : null;
}

export function isRedirectSignInRequested(search: string): boolean {
  return new URLSearchParams(search).get(SIGN_IN_PARAM) === "redirect";
}
