/** Standalone visual layouts intentionally retain their own chrome. */
export function isStandaloneVisualRoute(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/lp4" || pathname === "/lp4/" || pathname === "/lp3" || pathname === "/lp3/" || pathname === "/home2" || pathname === "/lp2" || pathname.startsWith("/lp2/");
}
