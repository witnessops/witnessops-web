const sharedLoginIssuer = 'https://auth.witnessops.com/id/realms/academy';
const originalAcademyIssuer = 'https://academy.witnessops.com/id/realms/academy';

// Both public endpoints serve the same Academy realm. Persist subjects in its
// original namespace so the learner service and the legacy MCP share one owner.
export function academyIdentityIssuer(configuredIssuer, verifiedIssuer) {
  if (!configuredIssuer || configuredIssuer !== verifiedIssuer) return null;
  return verifiedIssuer === sharedLoginIssuer ? originalAcademyIssuer : verifiedIssuer;
}
