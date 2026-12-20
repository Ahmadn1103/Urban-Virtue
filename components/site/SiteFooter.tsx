import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import { site } from "@/content/site";

const SHOP = [
  { href: "/shop", label: "All fragrances" },
  { href: "/shop?category=the-liquid-grail", label: "The Liquid Grail" },
  { href: "/shop?category=body-musk", label: "Body Musk" },
  { href: "/shop?category=single-notes", label: "Single Notes" },
  { href: "/custom-studio", label: "Custom blend" },
];

const HOUSE = [
  { href: "/about", label: "About" },
  { href: "/culture", label: "Art & culture" },
  { href: "/events", label: "Events" },
  { href: "/drops", label: "Drops and letters" },
];

// The close of every page (see app/layout.tsx), on gold: the way to the house's letters, the
// house's name set as large as the page allows, then the ways in. (The site takes no email
// addresses: the house has no way of writing to them yet. See project.md.)
export default function SiteFooter() {
  return (
    <footer className="site-footer gold">
      <div className="wrap">
        <div className="footer-top" data-reveal>
          <div>
            <h2 className="display-l">Letters from the house</h2>
            <p className="lede">New fragrances, limited drops and where to find us in person.</p>
          </div>
          {/* A button, not a bar: it keeps its own width in the column the form used to fill */}
          <Link className="btn btn-primary btn-xl" href="/drops#letters" style={{ justifySelf: "start" }}>
            <PendingBar />
            Read our letters
          </Link>
        </div>

        <p className="footer-name" aria-hidden="true">
          {site.name}
        </p>

        <div className="footer-links">
          <nav className="footer-col" aria-labelledby="footer-shop">
            <h2 id="footer-shop">Shop</h2>
            <ul>
              {SHOP.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>
                    <PendingBar />
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className="footer-col" aria-labelledby="footer-house">
            <h2 id="footer-house">The house</h2>
            <ul>
              {HOUSE.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>
                    <PendingBar />
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="footer-col">
            <h2>Contact</h2>
            <ul>
              <li>
                <a href={"mailto:" + site.email}>{site.email}</a>
              </li>
              <li>
                <a href={site.phoneHref}>{site.phone}</a>
              </li>
              {site.social.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noreferrer">
                    {s.label} {s.handle}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h2>Visit</h2>
            <ul>
              <li>By appointment in {site.city}</li>
              <li>
                <a className="text-link" href={site.booking} target="_blank" rel="noreferrer">
                  Book a session
                </a>
              </li>
            </ul>
            <address>
              Mail: {site.mail[0]}, {site.mail[1]}
            </address>
          </div>
        </div>

        <p className="footer-bottom">
          © {new Date().getFullYear()} {site.legalName}. Hand blended in {site.city}. Website by{" "}
          <a className="text-link" href="https://www.elegacy.tech" target="_blank" rel="noopener">
            Elegacy
          </a>
        </p>
      </div>
    </footer>
  );
}
