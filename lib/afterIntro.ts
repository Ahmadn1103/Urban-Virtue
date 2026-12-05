import { whenOpeningLifts } from "@/components/site/opening";

// Resolves once the page can be seen: at once when the opening isn't playing over it, otherwise
// as its cover starts to lift. Heavy work that isn't needed under the cover (flacon stills, the
// studio's scene) waits on this, so on a slow machine it never competes with the opening.
export function afterIntro(): Promise<void> {
  return new Promise((resolve) => {
    whenOpeningLifts(() => resolve());
  });
}
