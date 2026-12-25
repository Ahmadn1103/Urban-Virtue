# Urban Virtue: project notes

The website for Urban Virtue, a perfume house in Washington, DC that hand blends perfume oils in small batches. It is built to the Website Services Agreement in `docs/` (Section 1 lists the eleven things it must do) and replaces the house's Square Online store at urbanvirtue.co.

Stack: Next.js 16 (App Router, Turbopack), React 19, Three.js for the flacon, plain CSS with custom properties. No database: the collection is read from the house's Square catalogue, the bag is a cookie, and orders and email sign-ups go to the same Square account.

## Where each part of the agreement lives

| Agreement item | Where |
| --- | --- |
| 1. Luxury homepage and design | `app/page.tsx`, `components/home/HeroStage.tsx`, `app/home.css` |
| 2. Navy and gold | `app/globals.css` (the design system). Gold is the field colour and navy the accent: see "Design system" and item 8 under "To confirm with the client" |
| 3. Live mixing feature | `/custom-studio`: `components/hero/` and `app/custom-studio/studio.css` |
| 4. Photography | The house's own photographs in `public/images`. See "Photographs" below |
| 5. Categories and navigation | `/shop` (`components/shop/ShopBrowser.tsx`), the families list on the home page |
| 6. Shopping and checkout | `/shop/[slug]`, `/bag`, `app/api/bag`, `app/api/checkout`, `lib/square.ts` |
| 7. About | `/about`, with the house's own words in `content/story.ts` |
| 8. Art, culture, portfolio | `/culture`, titled "Portfolio & Collaborations": collaborations from Square (`lib/happenings.ts`), then the photographs (`content/culture.ts`), three of which are on the home page |
| 9. Newsletters and drops | `/drops` (`content/drops.ts`), the drop band and notice, and the email sign-up, saved to the house's Square customers |
| 10. Events | Dated events come from Square (`lib/happenings.ts`) and show on `/culture` and the home page. The client said the Events page was not needed (22 Dec 2026), so it was taken down and `/events` leads to `/culture` |
| 11. Video walkthrough | Not started: it follows the final photographs |

## Pages

| Route | What it is | Rendering |
| --- | --- | --- |
| `/` | "Create your perfect perfume" with the live flacon, the perfumer's choice, the story, families, drop countdown, studio, portfolio, events | Static, rebuilt every 5 minutes |
| `/shop` | The collection: a row of family pills, search, sort | Static, rebuilt from Square every 5 minutes |
| `/shop/[slug]` | One fragrance: sizes, quantity, add to bag, notes | Static, one per Square item, rebuilt every 5 minutes |
| `/custom-studio` | The blend studio | Static |
| `/about` | The story | Static |
| `/culture` | Collaborations, events and photographs | Static, rebuilt every 5 minutes |
| `/drops` | Countdown, letters archive | Static, rebuilt hourly |
| `/bag` | The bag and the Checkout button | Per request (reads the cookie) |
| `/checkout/confirmation` | Where Square sends the shopper back | Per request |
| `/api/bag`, `/api/checkout` | Route handlers | |

The header, footer, drop notice, the opening and the letters sign-up are in the root layout (`app/layout.tsx`, `components/site/`), so they stay mounted between pages. Every page but the home page opens with `components/site/PageHead.tsx`.

## Content the client edits through us

Everything a non-developer would want changed is in `content/`, and the collection is in Square:

- `content/site.ts`: contact details, social links, the booking link, the navigation, the four "Perfumers Choice" fragrances, and the `showSamples` switch.
- `content/story.ts`: the About copy, word for word from the house's current About page.
- `content/drops.ts`: drops (name, release date and time, summary) and the letters archive.
- `content/events.ts`: the bookable session, always on offer. Dated events are added in Square.
- `content/culture.ts`: collaborations sent to us directly (Al Faris, coming in 2027; Lasso by 7Spurs), and the photographs in the portfolio.
- **Events and collaborations are items in Square** (`lib/happenings.ts`). The house makes an item, puts it in a category named "Events" or "Collaborations" and in no other, and gives it a name, a photograph and a description. In the description, `Date:`, `Time:`, `Place:`, `City:`, `With:` and `Link:` may each stand on a line of their own; the rest is the text shown. It appears within five minutes, never in the shop or the studio, moves to the past the day after its date, and goes when the item is archived.
- **The collection is the house's Square catalogue** (`lib/products.ts`). Each item that sells online at the shop's location is a fragrance: its variations are its sizes and prices, its categories are the families, its first photograph is its picture, its description gives the intro and the notes ("Top Notes: … Middle Notes: … Base Notes: …", or "Scent Profile: a • b Mood: …" for single notes). A size marked sold out at the location is not offered; when all are, the fragrance shows "Sold out". Items set to "not available" online in Square, archived items and variable-priced items are left out. The address `/shop/<slug>` is made from the name ("Top Shotta By Urban Virtue" is `top-shotta-by-urban-virtue`), so renaming an item in Square changes its address. Changes show within five minutes. A fragrance with no photograph in Square shows the emblem.
- `content/site.ts`: `PERFUMERS_CHOICE` names the four featured fragrances by their address; any not in Square are filled from the rest of the collection. `SIGNATURES` in `app/page.tsx` works the same way.

**Sample content.** The house has not yet sent its release calendar or newsletters. Entries marked `sample: true` stand in so every layout can be reviewed, and each shows a visible "Sample" tag. `showSamples` is now `false` (since 19 Dec 2026), so they are hidden and the sections show their empty states until real entries replace them.

## To confirm with the client

These are noted in the code where they apply.

1. **Square keys.** The shop is empty, and checkout and sign-ups run in test mode, until `SQUARE_ACCESS_TOKEN` and `SQUARE_LOCATION_ID` are set (see `.env.example`). The token needs the `ITEMS_READ`, `ORDERS_WRITE`, `ORDERS_READ`, `PAYMENTS_WRITE`, `CUSTOMERS_READ` and `CUSTOMERS_WRITE` permissions. Done on 19 Dec 2026: the house's production keys are set in Vercel (Production) and the site takes real payments. No order has been paid through the site yet, so watch the first one.
2. **Custom blend.** Settled on 22 Dec 2026: one size, 60 ml, at $100 (`SIZES` in `lib/catalog.ts`), two or three fragrances, from the whole catalogue except Araq Al Nabi, Orchid Oud, Jummah Musk and Citrus Oud (`NOT_FOR_BLENDING` in `lib/organ.ts`). Since 25 Dec 2026 the studio shows every perfume (the client asked for the full selection): sold-out ones and these four are listed, marked "Sold out" or "Not blended", and cannot be chosen. Six fragrances to a blend, and a price set from Square, are paid extras not built.
3. **Catalogue details.** The collection, its sizes, prices and photographs are whatever the house's Square catalogue holds. The earlier copy of the catalogue (a CSV and screenshots of the old store) has been removed.
4. **Address and hours.** The live site shows 1763 Columbia Rd NW Ste 175 as "Location"; Yelp shows 4702 14th St NW; no public page gives opening hours. The site says "by appointment" and labels the Columbia Rd address "Mail".
5. **Email platform.** Sign-ups are saved as customers in Square. If the house sends email from somewhere else, `saveSignup` in `lib/square.ts` is the one function to replace.
6. **Shipping, tax, returns, privacy.** Shipping is a flat fee waived over a threshold, set in `content/site.ts` (`shipping`): $9, free at $100 and over, as the client confirmed on 22 Dec 2026. Sales tax is every tax switched on in the house's Square account for the location (today DC Sales Tax 6%), read from Square at checkout and applied to the whole order; shipping is not taxed. No returns or privacy policy has been supplied, so the site states none.
7. **Third-party names.** Three fragrances are listed under other houses' names (Initio, Gissah, Maison Francis Kurkdjian). The site shows the catalogue as supplied; how these should be described is the client's call.
8. **The colour scheme.** The agreement asks for "deep navy blue and foil gold ... applied across the whole site". The first build did that with navy backgrounds; the client then asked for the blue backgrounds to go and for three colours with clear roles. The site now uses both of the agreement's colours the other way round: gold for the fields, navy for the buttons, the emblem and the type. If the agreement is to match the site, that sentence wants a line in writing.
9. **The opening's navy card.** The opening starts on the emblem's own navy, with the name in gold, for about a second and a half before the gold fills the screen. That is the one navy field on the site, and the client asked for the blue backgrounds to go (item 8), so it wants showing to them (`demo/opener/`). To start on another colour, change `--intro-card` in `app/intro.css` and `card` in `components/site/opening.ts`, and the colour of the name on it (`.intro-card-foil`).
10. **Email sign-up.** Back since 22 Dec 2026 at the client's request: the footer, the home page's drop section and the Drops page. Each address is saved as a customer in Square with the reference "website-newsletter" or "website-drop-alert"; someone already a customer has it noted on their profile (`saveSignup` in `lib/square.ts`). The site sends no email itself, and does not enrol anyone in Square Loyalty. Letters shown on the site are the entries in `content/drops.ts`.

## Client review, 29 November

The client saw the demo and asked for three things, all done:

1. **The new emblem everywhere.** The source is `assests/new logo.jpeg`. Its copies in `public/brand/`: `uv-logo.jpg` (1024 px, for the header, the seals and link previews), `uv-logo-512.jpg` (the flacon's printed label), and `uv-logo-720.avif` / `.webp` (the opening). The favicon and app icons (`app/favicon.ico`, `app/icon.png`, `app/apple-icon.png`) are the UV monogram cut from it.
2. **A brighter gold.** From mustard (`#a38330`) to the gold foil of the emblem's lettering (`#d2a845`); see "Design system".
3. **The emblem in the opening.** It stands before the name, as it does in the header, and lands on the header's emblem as the name lands on the header's name.

He also asked that the home page's two buttons be seen without scrolling: on screens wider than 760 px the headline is now sized by the screen's height as well as its width (`--hm-fit` in `app/home.css`).

The 3D render of the real bottle waited for the new bottles; it arrived in December (see "The 2026 flacon").

## Photographs

The fragrances' photographs come from Square: upload them to each item there (`lib/square-images.ts` lists the hosts the site will show pictures from). The pictures left in `public/images` are used only as photographs on the home, about, culture, events and drops pages. When the December photographs arrive, put them in `public/images` and update the image paths in `content/culture.ts`, `content/drops.ts` and the ones named in `app/page.tsx` and `app/about/page.tsx`.

The sources were resized to at most 1800 px on the long edge (41 MB down to 30 MB); the full-size originals are in `assests/images-originals/`, which is not committed. Pictures are served as AVIF or WebP and kept for 31 days (`images` in `next.config.ts`). The optimised copies cannot be invalidated: a replaced picture needs a new file name (or `.next/cache/images` cleared).

On the home page each family's round picture is the photograph of one of its fragrances in Square, a different one for each family where it can be. The three pictures in the portfolio section are chosen by hand (`WALL`).

## The custom blend studio

- `components/hero/CustomBlend.tsx` renders the frame and its loading skeletons. `blend.js` fills and drives it. The flacon itself comes from `flacon.js`, which picks the design the site shows (see "The 2026 flacon" below). Both scripts load after the page, so the controls are usable before the 3D arrives.
- The organ is the shop's own collection (`lib/organ.ts`): every perfume, by family, with a search, opening on all of them; those sold out or not blended are marked and cannot be chosen. Square holds no colours or accords, so they are read from each fragrance's name and notes by the list of ingredients there; a new fragrance needs nothing done.
- A blend is two or three fragrances, each in 1 to 4 **parts**. The flacon's layers and the accord balance follow the parts as they change. The arithmetic is in `lib/catalog.ts` (`tierFills`, `mixColor`, `accordsOf`).
- A blend can be written into the address, so it can be shared or linked to: `/custom-studio?notes=lavender,taifi-rose,sandalwood&parts=1,2,2&name=Night+Garden` (`lib/blend-link.ts`). "Copy link" in the studio produces it, and the home page uses one to open the studio on the blend it shows.
- `lib/flaconStills.ts` renders still pictures of sealed flacons for the bag, the shop card and the home page. Bump `VERSION` there whenever the flacon's look changes, so cached pictures are redrawn.
- The flacon is drawn on a transparent canvas with no ground under it, lit to stand on gold. `liquidOpacity` thins the perfume: the home page uses it so the headline reads through the flacon.
- Above 1100 px wide the studio fills one screen: `--chrome-h` is the measured height of the notice and header, set by `blend.js`. Once a blend is sealed the three slots give way to the result, so "Add to bag" stays on screen.
- `tools/bottle-render/` holds the Blender scripts from the first demo. The only thing still used from them is `public/hero/bottle-empty.webp`, the studio's picture where WebGL is unavailable; the note thumbnails beside it are no longer referenced.
- **The home page's still** (`public/hero/flacon-still-2026-v2.avif` and `.webp`) is the hero flacon in its opening pose (empty, cap on, label printed), rendered by the flacon itself (`tools/flacon/render-still.mjs`) at 720 x 900 and twice the pixel density. It shows until the live flacon is drawn (`is-ready`), and wherever WebGL is missing. The camera frames the flacon by the frame's height, so the still is sized by height and lines up exactly. If the flacon or its label changes, render it again: create the flacon as `HeroStage` does, with `reduceMotion: true`, await `labelsReady`, then `settle()` and `snapshot("image/png")`, and convert the picture.
- **Kept light for slow machines** (`flacon3d.js`): shaders compile off the main thread (`compileAsync`) and nothing is drawn until they are done; `ready` resolves once the flacon is on screen with its label. Live flacons draw at most 1.5x the pixel density, with antialiasing only on low-density screens, and on the default GPU. A pointer move keeps the flacon drawing for 1.5 seconds, not the full twelve. Callers build only the sizes they show (the hero builds the 50 ml alone).

## The 2026 flacon

Since 22 December 2026 the site shows the house's real bottle: the 30 ml square flint flacon with the polished gold cap and the carnation label, as photographed in `assests/bottle 2026/` (eight photographs, 30 MB, not committed yet). `components/hero/flacon.js` chooses the design; the first flacon, `flacon3d.js`, is kept unchanged and comes back by exporting it there (the comments in `flacon.js` and `flaconAssets.js` say how).

- **Measured, not drawn by eye.** `tools/bottle-2026/measure/` solves the camera of each photograph and one bottle that fits them all (`joint.py`; within a few pixels in a thousand). In widths of the bottle (1 = 4.15 cm): depth 0.543, shoulder 1.264 with an arch and a dome, cap 0.444 across and 0.861 tall. The numbers are in `tools/bottle-2026/shape.json`. The label on the photographed sample was stuck on 1.35° askew; the 3D label is straight.
- **The label's print** (`public/hero/bottle-2026-label.webp`; full size in `tools/bottle-2026/label-art.png`) was lifted from four of the photographs: flattened, registered to each other, freed of the lighting, and separated into its purple, green and black inks (`rectify.py`, `inks.py`, `art.py`). It is the print over white; the shader lays the ink over the film.
- **Built in Blender.** `blender -b -P tools/bottle-2026/model.py` builds the glass, cap, collar and actuator from `shape.json`, saves `tools/bottle-2026/bottle-2026.blend` (with Cycles materials, the cavity, dip tube and label) and exports `public/hero/bottle-2026.glb`; `node tools/bottle-2026/pack.mjs` then packs it (16-bit positions, 8-bit normals, 147 KB) and puts the measurements in it. `-- --render 0401 0328` renders Cycles pictures from the photographs' own cameras, to lay over them. Blender 5.2 was used; it is not a dependency of the site.
- **In the browser** (`flacon2026.js`) only the outside of the glass and the gold are meshes. The glass's shader traces each ray through the thick walls and base, the hollow, the perfume's layers, the dip tube and the label from behind, so the walls bend what is behind them. The film on the front is translucent and carries opaque ink; the cap, collar and actuator are the first flacon's gold in the first flacon's room. The 60 ml is the photographed flacon, drawn at the scale the stills were rendered at.
- A blend of one's own is named on the label in the clear space between "Perfumery" and "Extrait de Parfum"; the house's flacon in the hero is left exactly as printed. The cap lifts higher and steps less far aside than the first flacon's, so the larger real cap stays inside the studio's frame.
- **New files, new names.** Browsers keep everything in `/hero` for a week (`vercel.json`), so a changed picture or model that keeps its name goes on showing the old one to anyone who has visited. The still was renamed `flacon-still-2026` (then `-v2` to `-v4`) for this reason, and the tent `tent-env-v2` (the old flacon's still had shown on first visits); give the model, the label or the tent a new name too if they change.
- `tools/flacon/render-still.mjs` renders the hero's still from whichever flacon `flacon.js` names; it now encodes with sharp (no ffmpeg). Where a Chromium's software GL cannot draw (some builds lose the context at once), `STILL_GPU=1` draws on the machine's graphics chip. The still also stands in for the studio's flacon without WebGL.

## The bag and checkout

- `lib/bag-core.ts` holds the rules; `lib/bag.ts` wraps it with the cookie. A bag line is a fragrance in one size (its Square variation id), or a custom blend. Only the shopper's choices are stored: names and prices are worked out from the catalogue on every read, so an edited cookie or request cannot change a price. If Square cannot be read, the bag's routes answer 503 and leave the cookie alone.
- Checkout is one button. `POST /api/checkout` builds a Square order from the bag (`lib/checkout.ts`) and returns the address of a Square-hosted payment page, which also collects the delivery address. Fragrances go to Square as their catalogue variations, so Square prices them and counts them against stock. Custom blends go as ad hoc lines with the recipe in the line's note. Each order also carries the location's taxes and the shipping fee (`shippingFor` in `lib/checkout.ts`).
- The confirmation page does not trust its address. Checkout keeps the Square order's id in a cookie (`uv_order`), and the page asks Square whether that order has been paid (`orderPaid` in `lib/square.ts`) before it thanks anyone and empties the bag; an unpaid or unknown order gets "No order".
- Modes: no keys is **test** (nothing charged, and the pages say so); keys with `SQUARE_ENVIRONMENT` unset is Square's **sandbox**; `SQUARE_ENVIRONMENT=production` is **live**.
- Every call to Square gives up after 8 seconds (`lib/square.ts`). A timeout or a dropped connection is a `SquareError` like Square's own refusals, so checkout and sign-up answer with their friendly message, never a crash. Nothing is retried on its own: a payment must never be sent twice.
- In the bag, a change of quantity or a removal shows at once and is sent in the background, one request at a time (the bag is a cookie, so two at once would each start from the same old copy). If one fails, only that change is undone and a message says so. Checkout waits for any change still on its way, so Square gets the bag on screen.

## Design system

Three colours, each with one job (`app/globals.css`):

- **Gold** (primary) is the field colour: the header, the opening of every page, the bands, the footer, and the giant words set across ivory. Add the class `gold` to a section to make one. It is the gold foil of the emblem's lettering (`--gold-600: #d2a845`, with `--gold-700` and `--gold-500` a step either side). The giant words on ivory use the deeper `--gold-700`, so they still read on the light page.
- **Ivory** (secondary) is the page everything else is read on. `ivory` puts an ivory sheet back on a gold field (the studio's two panels).
- **Navy** (accent) is the emblem, the type, and the one button a screen most wants pressed.

Photographs and the colours of the perfume notes supply everything else. On gold, large type is ivory and small type is navy: ivory is too pale on gold to read at text size.

The look is flat: no gradients, no soft shadows, no outlines, no divider lines. Surfaces are told apart by a step in tone (`--surface`, `--surface-2`) and by space. Three shapes recur: the circle (the emblem, the date mark, the family pictures), the arch (every fragrance stands in one) and the pill (every button and field). Type is Oswald, condensed and in capitals, for headings and the giant words, and Jost for everything read as text. A fine paper grain (`public/art/grain.png`) lies over the whole page.

The layout follows the reference the client chose (`assests/233242ce1fab8f8d3f8c00eb459558e5.mp4`): a field of colour with the headline as large as the screen allows and the bottle standing in the words; the emblem turning on the line where the field ends; photographs and words in a chequerboard with the name set across them; round pictures; overlapping pictures; and the same colour to close.

The home page's two main actions are the ways into the studio, at the client's request: a navy "Create your own blend" and an ivory "Start from this blend", both in the largest button size (`btn-xl`). "Shop the collection" is a link in the sentence beside them. "Home" leads the header links, and the emblem and name link home from every page.

Motion:

- **The opening** (`components/site/Intro.tsx`, `app/intro.css`, `components/site/opening.ts`): a navy card with the house's emblem and its name in gold, as on the emblem itself. A drop of oil forms between the two words and falls; where it lands the gold rises and fills the screen, and the name turns ivory as the surface passes it. Then the emblem and the name shrink up into their places in the header (the script measures both: `--intro-s`, `-ax` ... for the words, `--intro-cs`, `-cx`, `-cy` for the emblem), and the page is there, on the same gold. The emblem, its gap and the name with its drop measure 7.417em, which sizes the name; `tests/opening.test.ts` checks the sum. On an upright phone the two words stand one on the other and fill the screen's width (they are the same width to within a hair). It plays once per visit (a `sessionStorage` flag), never with reduced motion, and not at all without scripts; a press, a key or a turn of the wheel ends it early. `demo/opener/` has it filmed on a phone and on a desktop; `tools/opening/film.mjs` films it again after a change.
  - It is on screen from the first paint, and the page loads behind it. The name is drawn from outlines (`components/site/wordmark.ts`, written by `tools/opening/wordmark.py`), so it does not wait for a web font, and every move is a transform or an opacity, which the browser runs off the page's own thread. Every move names both its ends and nothing is given two moves of the same kind at once, so a browser can hand each to the graphics chip whole (`tests/opening.test.ts` checks the first).
  - **Kept smooth on a phone** (it dropped frames there, most of all as the gold filled the screen). A phone's graphics chip is shared: whatever the page behind draws is taken from the opening's frames. So the two are kept apart. The card comes in and the drop hangs while the page gets ready behind it; the drop lets go 0.52 seconds in if nothing on the page is asking it to wait, otherwise when that is done, and never later than 2.4 seconds (`drop` and `wait` in `opening.ts`; the hanging drop swells a little as a sign of waiting). The home page's flacon asks (`data-intro-hold`) until it is drawn, and behind the cover it draws that one frame and then nothing until the cover goes (`setHeld` in `flacon3d.js`); on a phone it is not even built until the card's letters are in. The flood itself is cheap to draw: a sheet's gold is one flat picture with its wavy edge cut once (the outlines are written by `tools/opening/waves.mjs`), and the ivory name is drawn twice, in a band as deep as the surface that is cut to the wave on each frame and in a plain rectangle below it, where before the whole sheet, name and all, was cut on every frame. And the page under the cover is not repainted while the opening runs: it stands on a layer of its own while the colour behind it turns (see the end of `app/intro.css`). Measured in Chrome set up as a phone, with the processor slowed four times and no graphics chip: 50 frames dropped over the opening before, 1 after. It has not been measured on a phone itself.
  - Nothing that every element of the page depends on changes as the cover lifts, so the lift restyles only the cover and its last moves start on time. The page's own entrances are held by a separate attribute, `<html data-hush>`, which the script removes two frames after the lift, once the name's flight is running on the compositor; the name's landing measurements are set on `.intro`, not on `<html>` (custom properties set on `<html>` would restyle every element). Measured in Chrome with the processor slowed six times: the main thread's work in the frame the flight starts fell from about 200 ms to about 25 ms.
  - The cover lifts once the gold has filled the screen (1.18 seconds after the drop lets go: 1.7 seconds in, on a page that was ready in time) and the page is ready to be seen: the fonts are in, every picture in the first screen has loaded, and nothing on the page is asking it to wait. It never waits past 3.8 seconds. Nothing under the cover starts its own entrance until it lifts, and the flacon's first pour waits for it too (`whenOpeningLifts`; `lib/afterIntro.ts` is the same as a promise, used by the flacon stills and the studio's scene).
  - On the home page the whole arrival takes three seconds: the cover is up at 1.7, the name is in the header by 2.3, and the flacon, already standing there as the cover goes, has been filled and sealed by 3. To fit, the flacon composes its blend at five times life's pace (`PACE` in `components/home/HeroStage.tsx`, `setPace` in `flacon3d.js`); in the studio it moves at life's pace, as before.
  - `<html data-intro>` says where it is (the values are listed in `opening.ts`). To retime it, change the times at the top of `app/intro.css` and `filled` in `opening.ts` together.
  - On an iPhone whose browser floats its bar over the foot of the page (iOS 26), a layer fixed to the screen stops above the bar and the page shows under it. The cover reaches 220 px further down there (`--intro-apron`), behind the bar; the card keeps to the screen. The same will be true of any other full-screen layer.
  - `tools/opening/film.mjs` films it on a clock that stands still until the page is ready. It lets waits of under 60 ms through on the real clock meanwhile: the flacon asks every 10 ms whether its shaders have compiled, where the browser cannot tell it.
- **What loads when.** The flacon's code (Three.js, the largest file on the site) and the emblem for its label are listed in the home page's `<head>` as files to fetch at once (`components/hero/FlaconAhead.tsx`), so they download alongside the page, not after it has come to life. The still flacon further down the home page (`StudioFlacon`) is not drawn until it is within a screen of being seen, which keeps a second WebGL renderer out of the way while the page starts. The shop's grid is in the page's HTML and is not built a second time in the browser; only a small part reads the address for filters (`components/shop/ShopBrowser.tsx`).
- **Entrances** (`components/site/Reveals.tsx`): anything marked `data-reveal` below the fold rises into place as it arrives. It uses the Web Animations API and writes no classes or attributes, because React reports any attribute it did not put there itself.
- **The home page's headline** is cut as blocks: 16 hard-edged copies in a darker gold stand behind each letter, and their direction eases toward the pointer (`--ex`, `--ey`, steered by `components/home/HeroStage.tsx`). The client asked for the word to look 3D and to run through the bottle; it is the one place the site uses `text-shadow`. Each step of the lean repaints the giant word, so the copies were cut from 24 to 16 at twice the step (the same depth), and the lean stops as soon as a change would be too small to see.
- **Nothing moves forever on its own.** The flacon sways while something is happening and for twelve seconds after, then comes to rest facing front and stops drawing until it is touched again (`wake()` in `flacon3d.js`). The emblem's ring of words turns with the scroll, not with the clock, and stands still in browsers that cannot tie an animation to scrolling.
- Buttons give slightly when pressed. Everything is transform and opacity, and everything stands still for a visitor who asks for reduced motion.
- **The menu is a sheet let down from the header**, not a dialog: transform and opacity, the links arrive in a short stagger, the bars become a close mark, and it reaches behind an iPhone's floating bar. Hover styles apply only where there is a pointer (`@media (hover: hover)`), so a tap does not leave a hover behind. `components/site/NavFeedback.tsx` acknowledges every link tap at once.
- **Photographs** are set with `components/site/Picture.tsx` (styles in `app/pictures.css`): it holds the picture's place in a flat tone and fades it in once loaded. The pictures in `public/images` are WebP (4.9 MB down to 2.8 MB); a replaced picture still needs a new file name.

`node <tasteskill>/scripts/lint.mjs app components content` (the design linter used during the build) reports no failures.

## Working on it

```bash
npm install --legacy-peer-deps   # eslint-config-next is pinned to 14.x; see below
npm run dev                      # http://localhost:3000
npm test                         # 112 tests, Node's own test runner, no extra dependencies
npx tsc --noEmit                 # type check
npm run build                    # production build
```

- Tests are in `tests/` and cover the pure logic: reading the Square catalogue, sizes and prices, the bag, the Square order, sign-up validation, drop dates, blend arithmetic and blend links. `tests/opening.test.ts` holds the opening's letters, stylesheet and timetable to each other. `tools/test/register.mjs` lets Node resolve the `@/` imports.
- `AGENTS.md` asks that the Next.js docs in `node_modules/next/dist/docs/` be read before changing framework code: this version differs from older ones (async `params` and `cookies`, `preload` on images, `revalidate` on pages).
- `npm run lint` does not run: `eslint.config.mjs` imports a path the pinned `eslint-config-next` 14.x does not export. This predates the redesign and does not block builds.
- Deploying: pushing to `main` on GitHub deploys through Vercel. `vercel.json` sets the install command, caching for `/images`, `/hero`, `/art` and `/brand`, and security headers. Set the environment variables from `.env.example` in Vercel.
