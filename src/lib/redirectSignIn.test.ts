import { describe, expect, it } from "vitest";
import { getSameOriginSignInUrl, isRedirectSignInRequested } from "./redirectSignIn";

const AUTH_DOMAIN = "traffic-light-debate.firebaseapp.com";

describe("redirect sign-in", () => {
  it("moves from web.app to the auth domain, where browsers keep the redirect result", () => {
    const url = getSameOriginSignInUrl("traffic-light-debate.web.app", AUTH_DOMAIN);

    expect(url).toBe("https://traffic-light-debate.firebaseapp.com/teacher?signin=redirect");
    expect(isRedirectSignInRequested(new URL(url!).search)).toBe(true);
  });

  it.each([AUTH_DOMAIN, "localhost", "traffic-light-debate--pr-1-abc.web.app"])(
    "stays on %s",
    (hostname) => {
      expect(getSameOriginSignInUrl(hostname, AUTH_DOMAIN)).toBeNull();
    },
  );

  it("does not start signing in on an ordinary visit", () => {
    expect(isRedirectSignInRequested("")).toBe(false);
  });
});
