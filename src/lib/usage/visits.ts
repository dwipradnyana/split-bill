/** Published bills are never counted: the address is a secret (FR-28, NFR-11). */
export function isPrivatePath(pathname: string): boolean {
  return pathname === "/b" || pathname.startsWith("/b/");
}

/** Last check before a visit is sent: no bill links, and only the plain page address. */
export function cleanVisit<E extends { url: string }>(event: E): E | null {
  let url: URL;
  try {
    url = new URL(event.url);
  } catch {
    return null;
  }
  if (isPrivatePath(url.pathname)) return null;
  return { ...event, url: url.origin + url.pathname };
}
