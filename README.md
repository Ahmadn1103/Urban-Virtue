# Urban Virtue

The website for Urban Virtue, a perfume house in Washington, DC. Next.js 16 (App Router), React 19 and Three.js.

It has a shop of 41 fragrances with a bag and Square checkout, a 3D studio for composing a custom blend, and pages for the house's story, its portfolio and collaborations, its events and its fragrance drops.

## Run

```bash
npm install --legacy-peer-deps
npm run dev        # http://localhost:3000
npm test
npm run build
```

Copy `.env.example` to `.env.local` to connect Square. Without it the site runs in test mode: checkout and email sign-ups work end to end and say plainly that nothing was charged or saved.

## Where things live

- `app/`: one folder per page, plus `globals.css` (the design system).
- `components/site/`: header, footer, sign-up form, countdown.
- `components/hero/`: the custom blend studio and its 3D flacon.
- `content/`: the words, dates and links the client will want changed.
- The catalogue is read from the house's Square account (`lib/products.ts`); set the Square variables from `.env.example`.
- Events and collaborations are items in Square too (`lib/happenings.ts`), and the custom blend's fragrances are the shop's own (`lib/organ.ts`).
- `lib/`: the logic (catalogue, bag, checkout, drops), with tests in `tests/`.

`project.md` has the detail: how each part works, what is sample content, and what still needs confirming with the client.
