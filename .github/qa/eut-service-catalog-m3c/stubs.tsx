import type { ReactNode } from "react";
// No connection to a live API, analytics, advertising or application shell in local fixture.
export function PageShell({ children }: { children: ReactNode }) { return <>{children}</>; }
export function SponsoredPublicSlot() { return null; }
export function getPublicServiceCategories() { throw new Error("Loader must not be called in this fixture"); }
