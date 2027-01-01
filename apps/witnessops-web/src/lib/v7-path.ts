/** Select just the four V7 documents. All other requests keep their original handler. */
const pages = new Map<string, "reviews-en" | "reviews-pl" | "automation-en" | "automation-pl">([
  ["/", "reviews-en"], ["/pl", "reviews-pl"],
  ["/automation", "automation-en"], ["/pl/automatyzacja", "automation-pl"],
]);

export function v7Document(pathname: string) {
  const path = pathname.length > 1 && !pathname.endsWith("//") ? pathname.replace(/\/$/, "") : pathname;
  return pages.get(path) ?? null;
}

export function v7Path(method: string, host: string, pathname: string) {
  if (host !== "witnessops.com" || (method !== "GET" && method !== "HEAD")) return null;
  return v7Document(pathname);
}
