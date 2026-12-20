"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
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

// Whatever stands outside the header and can be reached: put out of reach while the menu is down
const BEHIND = "body > :not(header, script, style, link, template, next-route-announcer)";

// The menu button and its sheet (narrow screens). The header stays where it is, and stays live:
// the button's two bars cross into a close mark, and a gold sheet is let down from under the
// header's edge to the foot of the screen, with the links arriving on it one after another. It
// goes back the way it came. Every move is a transform or an opacity (app/globals.css); nothing
// here keeps time, so a visitor who asks for reduced motion simply gets it open or shut.
//
// It is not a <dialog>: a modal one covers the header it belongs to and puts the button that
// opened it out of reach. So the rest of the page is made inert by hand while the sheet is down,
// Escape closes it, and the page behind does not scroll.
export function SiteMenu({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const id = useId();
  const [open, setOpen] = useState(false);
  // The link that was pressed: it stays lit while its page is on the way
  const [going, setGoing] = useState("");
  // How much of the screen is left under the header, in px (the sheet's own reach is longer)
  const [room, setRoom] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const giveUp = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Opened from the keyboard (a press of Enter or Space is a click with no pointer behind it)
  const byKey = useRef(false);

  // The sheet stays down over the old page until the new one is there, and lifts to show it
  useEffect(() => {
    clearTimeout(giveUp.current);
    setOpen(false);
    setGoing("");
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const header = button.current?.closest("header");
    const measure = () => {
      if (header) setRoom(Math.max(0, Math.round(window.innerHeight - header.getBoundingClientRect().bottom)));
    };
    measure();

    // The page behind: out of reach, and held still (see html[data-menu] in app/globals.css)
    root.setAttribute("data-menu", "");
    const behind = Array.from(document.querySelectorAll(BEHIND)).filter((el) => !el.hasAttribute("inert"));
    behind.forEach((el) => el.setAttribute("inert", ""));

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    // A screen turned or a window widened until the header shows its links: the sheet goes
    const wide = matchMedia("(min-width: 1100px)");
    const onWide = () => wide.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", measure);
    wide.addEventListener("change", onWide);

    // The sheet starts from its top. For a visitor on the keyboard, focus goes down with it to
    // its first link; under a finger or a pointer focus is left alone (the links follow the
    // button in the page, so they are the next stop either way).
    const scroller = sheet.current?.querySelector(".site-menu-in");
    if (scroller) scroller.scrollTop = 0;
    if (byKey.current) sheet.current?.querySelector<HTMLElement>("nav a")?.focus({ preventScroll: true });

    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", measure);
      wide.removeEventListener("change", onWide);
      root.removeAttribute("data-menu");
      behind.forEach((el) => el.removeAttribute("inert"));
      // Focus comes back up with it, if it was down there
      if (sheet.current?.contains(document.activeElement)) button.current?.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => () => clearTimeout(giveUp.current), []);

  function follow(href: string) {
    // The page already open: there is nothing to wait for
    if (href === pathname) return setOpen(false);
    setGoing(href);
    // Its page is on the way. Should it never come, the sheet does not stay down for ever.
    clearTimeout(giveUp.current);
    giveUp.current = setTimeout(() => {
      setOpen(false);
      setGoing("");
    }, 4000);
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className="menu-btn"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls={id}
        onClick={(e) => {
          byKey.current = e.detail === 0;
          setOpen(!open);
        }}
      >
        <span className="menu-bars" aria-hidden="true">
          <i />
          <i />
        </span>
      </button>

      <div
        ref={sheet}
        id={id}
        className="site-menu"
        data-open={open ? "" : undefined}
        style={room ? ({ "--menu-room": room + "px" } as CSSProperties) : undefined}
      >
        <div className="site-menu-sheet gold">
          <div className="site-menu-in">
            <nav aria-label="Main">
              {items.map((item, i) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                  data-going={going === item.href ? "" : undefined}
                  style={{ "--i": i } as CSSProperties}
                  onClick={() => follow(item.href)}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="site-menu-foot" style={{ "--i": items.length } as CSSProperties}>
              <a href={"mailto:" + site.email}>{site.email}</a>
              <a href={site.phoneHref}>{site.phone}</a>
              <span>{site.city}</span>
            </div>
          </div>
        </div>
      </div>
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
