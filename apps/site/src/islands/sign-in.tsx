import { LinkButton } from "@uiuxengine/react";
import { IconUser } from "@uiuxicons/react/icons/user";
import { useEffect, useState } from "react";

/** How long the page waits to hear whether someone is signed in. */
const TIMEOUT_MS = 5000;

/** Whether the visitor is signed in. Anything but a clear yes, no answer included, is a no. */
async function isSignedIn(): Promise<boolean> {
  try {
    const response = await fetch("/api/session", {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return false;
    const session = (await response.json()) as { signedIn?: unknown } | null;
    return session?.signedIn === true;
  } catch {
    return false;
  }
}

/**
 * The link to the account page, which another deployment serves (ADR 0056). It works without
 * script, and says "Account" once the visitor is known to be signed in.
 */
export function SignIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void isSignedIn().then(setSignedIn);
  }, []);
  return (
    <LinkButton
      className="sign-in-link"
      size="sm"
      icon={IconUser}
      href="/account/"
      label={signedIn ? "Account" : "Sign in"}
    />
  );
}
