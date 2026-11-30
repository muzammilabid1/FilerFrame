import { signIn } from "next-auth/react";

// Google OAuth uses Auth.js when the provider is configured on the server.
export function loginWithGoogle(returnTo) {
  return signIn("google", { callbackUrl: returnTo });
}
