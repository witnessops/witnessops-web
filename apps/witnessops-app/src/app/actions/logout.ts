"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { signOut } from "@workos-inc/authkit-nextjs";
import { authConfiguration } from "../../lib/auth-config";
import { revokeCurrentSession } from "../../lib/auth";
import { appAuthMode } from "../../lib/auth-mode";
import { clearKeycloakLogoutCookies } from "../../lib/keycloak-preauth";
import { keycloakRuntime } from "../../lib/keycloak-runtime";
import { buildKeycloakEndSessionUrl } from "../../lib/keycloak-oidc";
export async function logout() {
  const { origin } = authConfiguration(), incoming = await headers();
  if (incoming.get("origin") !== origin || ![null, "same-origin", "none"].includes(incoming.get("sec-fetch-site"))) throw new Error("Use the app origin.");
  if (appAuthMode() === "keycloak") {
    const idToken = await revokeCurrentSession();
    const jar = await cookies();
    clearKeycloakLogoutCookies(jar, origin);
    let endSession: string | null = null;
    if (idToken) {
      try {
        const { configuration, settings } = await keycloakRuntime();
        endSession = buildKeycloakEndSessionUrl(configuration, settings, idToken);
      } catch { /* Durable local revocation already completed. */ }
    }
    redirect(endSession ?? `${origin}/`);
  }
  await revokeCurrentSession();
  // Durable local revocation precedes cookie deletion/provider redirect. Next
  // server actions use a 303 after POST. AuthKit terminates the provider
  // session and deletes its host-only cookie without deleting workspace data.
  await signOut({ returnTo: `${origin}/` });
}
