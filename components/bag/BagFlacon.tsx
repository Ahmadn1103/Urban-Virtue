/* eslint-disable @next/next/no-img-element -- data-URL snapshot of the 3D flacon (lib/flaconStills) */
import type { BlendLine } from "@/lib/bag";

type Props = {
  line: BlendLine;
  src?: string; // still of the studio's 3D flacon, once rendered
  failed: boolean; // WebGL unavailable
};

// A custom blend's flacon in the bag: the studio's own render once it is ready
export default function BagFlacon({ line, src, failed }: Props) {
  return (
    <div className="bag-flacon" role="img" aria-label={`${line.name} flacon, ${line.size.label}`}>
      {src ? (
        <img src={src} alt="" width={180} height={240} />
      ) : failed ? (
        // Stand-in without WebGL: one band per note, as poured, as tall as its share
        <div className="bag-flacon-still" aria-hidden="true">
          <span className="bag-flacon-cap" />
          <span className="bag-flacon-glass">
            {line.notes
              .map((n, i) => <i key={n.id} style={{ background: n.color, flexGrow: line.parts[i] }} />)
              .reverse()}
          </span>
        </div>
      ) : (
        <div className="flacon-skeleton" aria-hidden="true">
          <span className="flacon-skeleton-cap" />
          <span className="flacon-skeleton-body" />
        </div>
      )}
    </div>
  );
}
