import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import { SIZES } from "@/lib/catalog";
import { money } from "@/lib/variants";
import CardPending from "./CardPending";
import StudioFlacon from "./StudioFlacon";

const from = Math.min(...SIZES.map((z) => z.rawPrice));

// First tile of the collection: the studio, shown as one of its own flacons
export default function CustomBlendCard() {
  return (
    <Link className="product-card custom-card" href="/custom-studio">
      <span className="product-card-img custom-card-img">
        <StudioFlacon width={240} />
        <span className="tag product-badge">Made to order</span>
        <CardPending />
        <PendingBar />
      </span>
      <span className="product-card-body">
        <span className="product-name">Your own blend</span>
        <span className="product-house">Custom blend studio</span>
        <span className="product-preview">Two or three notes, in the parts you choose</span>
        <span className="product-price num">From {money(from)}</span>
      </span>
    </Link>
  );
}
