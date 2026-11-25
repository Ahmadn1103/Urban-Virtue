import { DROPS } from "@/content/drops";
import { visible } from "@/content/site";
import { pickDrop } from "@/lib/drops";
import DropNoticeBar from "./DropNoticeBar";

// The slim line above the header on every page while a drop is coming or has just come out
export default function DropNotice() {
  const drop = pickDrop(visible(DROPS), Date.now());
  return drop ? <DropNoticeBar drop={drop} /> : null;
}
