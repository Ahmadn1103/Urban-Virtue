import Picture from "@/components/site/Picture";
import type { Happening } from "@/lib/happenings";

// "Spring 2027, with Yvette Crocker"
export function collabMeta(c: Happening): string {
  return [c.dateLabel, c.partner && `with ${c.partner}`, c.place, c.city]
    .filter((x, i, all) => x && all.indexOf(x) === i)
    .join(", ");
}

// One collaboration, as the house wrote it in Square: its picture, then who, when and what.
// `feature` sets one that is still to come across the page, picture beside words.
export default function Collab({ collab, feature = false }: { collab: Happening; feature?: boolean }) {
  const meta = collabMeta(collab);
  return (
    <li className={feature ? "co-feature" + (collab.image ? "" : " is-plain") : undefined}>
      {collab.image && (
        <div className="plate-img">
          <Picture
            src={collab.image}
            alt={collab.imageAlt}
            fill
            sizes={feature ? "(max-width: 900px) 100vw, 50vw" : "(max-width: 520px) 100vw, (max-width: 900px) 50vw, 32vw"}
          />
        </div>
      )}
      <div className="co-words">
        <h3 className={feature ? "display-m" : undefined}>{collab.title}</h3>
        {meta && <p className="meta">{meta}</p>}
        {collab.summary && <p>{collab.summary}</p>}
        {collab.href && (
          <a className="text-link" href={collab.href} target="_blank" rel="noreferrer">
            See more<span className="sr-only"> about {collab.title}</span>
          </a>
        )}
      </div>
    </li>
  );
}
