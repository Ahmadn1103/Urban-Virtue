"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import PendingBar from "@/components/PendingBar";
import { site, type NavItem } from "@/content/site";

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

// A row of links in the header (wide screens). There are two: one each side of the name.
export function SiteNav({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav className="site-nav" aria-label={label}>
      {items.map((item) => {
        const current = isCurrent(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={"nav-link" + (current ? " is-active" : "")}
            aria-current={current ? "page" : undefined}
          >
            <PendingBar />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

// The menu button and its full-screen sheet (narrow screens). A native <dialog> gives focus
// trapping, Escape to close and an inert page behind it for free.
export function SiteMenu({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);

  // Following a link closes the sheet
  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  return (
    <>
      <button
        type="button"
        className="menu-btn"
        aria-label="Open menu"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M3.5 8h17M3.5 16h17" />
        </svg>
      </button>

      <dialog ref={dialog} className="site-menu gold" aria-label="Menu">
        <div className="site-menu-in">
          <div className="site-menu-top">
            <span className="lockup-name">{site.name}</span>
            <button type="button" className="menu-btn" aria-label="Close menu" onClick={() => dialog.current?.close()}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M5 5l14 14M19 5 5 19" />
              </svg>
            </button>
          </div>
          <nav aria-label="Main">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                onClick={() => dialog.current?.close()}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="site-menu-foot">
            <a href={"mailto:" + site.email}>{site.email}</a>
            <a href={site.phoneHref}>{site.phone}</a>
            <span>{site.city}</span>
          </div>
        </div>
      </dialog>
    </>
  );
}

// The bag button, lit while the bag page is open
export function BagLink({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = pathname === "/bag";
  return (
    <Link
      className={"bag-btn" + (current ? " is-active" : "")}
      href="/bag"
      aria-label="Your bag"
      aria-current={current ? "page" : undefined}
    >
      <PendingBar />
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
        <path d="M5.5 8h13l-1 12h-11z" />
        <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
      </svg>
      {children}
    </Link>
  );
}
