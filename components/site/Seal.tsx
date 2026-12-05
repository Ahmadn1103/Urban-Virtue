import { useId } from "react";
import Image from "next/image";

// The emblem with a line of words turning slowly round it: the round mark that sits where one
// section meets the next. Decorative, so it is hidden from screen readers.
export default function Seal({ words }: { words: string }) {
  const id = useId();
  return (
    <span className="seal" aria-hidden="true">
      <svg className="seal-ring" viewBox="0 0 100 100">
        <defs>
          <path id={id} d="M50 50m-41 0a41 41 0 1 1 82 0a41 41 0 1 1-82 0" />
        </defs>
        <text>
          <textPath href={"#" + id} textLength="254" lengthAdjust="spacing">
            {words}
          </textPath>
        </text>
      </svg>
      <span className="seal-disc">
        <Image src="/brand/uv-logo.jpg" alt="" width={160} height={160} />
      </span>
    </span>
  );
}
