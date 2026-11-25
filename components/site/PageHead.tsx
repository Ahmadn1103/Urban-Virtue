import type { ReactNode } from "react";

type Props = { title: string; children?: ReactNode; id?: string };

// How every page but the home page opens: a gold field carrying on from the header, with the
// page's name set large and a sentence or two beside it.
export default function PageHead({ title, children, id }: Props) {
  return (
    <header className="page-head gold">
      <div className="wrap page-head-in">
        <h1 id={id} className="display-xl">
          {title}
        </h1>
        {children && <div className="page-head-side">{children}</div>}
      </div>
    </header>
  );
}
