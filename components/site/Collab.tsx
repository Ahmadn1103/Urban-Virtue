import Picture from "@/components/site/Picture";
import type { Happening } from "@/lib/happenings";

// "Spring 2027, with Yvette Crocker"
export function collabMeta(c: Happening): string {
  return [c.dateLabel, c.time, c.partner && `with ${c.partner}`, c.place, c.city]
    .filter((x, i, all) => x && all.indexOf(x) === i)
    .join(", ");
}

// One collaboration or event: its picture, then who, when and what. `feature` sets it across the
// page, picture beside words, with up to four more of its pictures beneath.
export default function Collab({ collab, feature = false, coming = false }: { collab: Happening; feature?: boolean; coming?: boolean }) {
  // "Coming 2027": a month, a season or a year alone does not say it is still to come
  const meta = (coming && collab.precision === "period" ? "Coming " : "") + collabMeta(collab);
  const [first, ...rest] = collab.images;
  const more = feature ? rest.slice(0, 4) : [];
  return (
    <li className={feature ? "co-feature" + (first ? "" : " is-plain") : undefined}>
      {first && (
        <div className="plate-img">
          <Picture
            src={first.src}
            alt={first.alt}
            fill
            sizes={feature ? "(max-width: 900px) 100vw, 50vw" : "(max-width: 520px) 100vw, (max-width: 900px) 50vw, 32vw"}
          />
        </div>
      )}
      <div className="co-words">
        <h3 className={feature ? "display-m" : undefined}>{collab.title}</h3>
        {meta && <p className="meta">{meta[0].toUpperCase() + meta.slice(1)}</p>}
        {collab.summary && <p>{collab.summary}</p>}
        {collab.href && (
          <a className="text-link" href={collab.href} target="_blank" rel="noreferrer">
            Visit {new URL(collab.href).hostname.replace(/^www\./, "")}
          </a>
        )}
      </div>
      {more.length > 0 && (
        <div className={"co-more" + (more.length === 2 ? " is-pair" : more.length > 2 ? " is-row" : "")}>
          {more.map((p) => (
            <div key={p.src} className="plate-img">
              <Picture src={p.src} alt={p.alt} fill sizes={more.length > 2 ? "(max-width: 900px) 50vw, 32vw" : "(max-width: 900px) 100vw, 66vw"} />
            </div>
          ))}
        </div>
      )}
    </li>
  );
}
