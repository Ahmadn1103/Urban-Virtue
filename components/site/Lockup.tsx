import Image from "next/image";
import { site } from "@/content/site";

// The emblem beside the house's name
export default function Lockup() {
  return (
    <span className="lockup">
      <span className="lockup-seal">
        <Image src="/brand/uv-logo.jpg" alt="" width={88} height={88} />
      </span>
      <span className="lockup-name">{site.name}</span>
    </span>
  );
}
