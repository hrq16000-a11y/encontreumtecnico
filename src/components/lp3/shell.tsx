import type { ReactNode } from "react";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { CookieNotice } from "@/components/cookie-notice";
import { BackToTop } from "@/components/back-to-top";
import { FreeSearchHelp } from "@/components/free-search-help";
import "./theme.css";

/** Frozen visual shell; consent and assistance use the live protected portal. */
export function Lp3Shell({ children }: { children: ReactNode }) {
  return <div data-lp3-snapshot="5a91b57a" className="lp3-theme flex min-h-screen flex-col bg-background pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
    <SiteHeader />
    <main id="conteudo-principal" tabIndex={-1} className="lp3-soft-arrival flex-1">{children}</main>
    <SiteFooter />
    <CookieNotice />
    <FreeSearchHelp />
    <BackToTop />
  </div>;
}
