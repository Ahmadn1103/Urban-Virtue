import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PendingBar from "@/components/PendingBar";
import ProductCard, { CARD_IMAGE_SIZES } from "@/components/shop/ProductCard";
import ProductPurchase from "@/components/shop/ProductPurchase";
import Picture from "@/components/site/Picture";
import { getProduct, getProducts, getRelated, toCard } from "@/lib/products";

// Every fragrance in the Square catalogue is prerendered and rebuilt at most every five minutes. One
// added in Square later is rendered on its first visit; an address that matches none is a 404.
export const revalidate = 300;

export async function generateStaticParams() {
  // If Square can't be read during a build, the build still finishes: each fragrance's page is
  // then made the first time it is asked for
  try {
    return (await getProducts()).map((p) => ({ slug: p.slug }));
  } catch (err) {
    console.error("[shop] Square catalogue unavailable at build time", err);
    return [];
  }
}

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return {};
  const notes = product.notes
    ? [...product.notes.top, ...product.notes.heart, ...product.notes.base]
    : product.profile || [];
  return {
    title: product.name,
    description: product.intro ?? `${product.name}: ${notes.join(", ")}.`,
    openGraph: { images: [product.image] },
  };
}

const TIERS = [
  { key: "top", label: "Top", hint: "First impression" },
  { key: "heart", label: "Heart", hint: "The character" },
  { key: "base", label: "Base", hint: "What lingers" },
] as const;

export default async function ProductPage({ params }: PageProps<"/shop/[slug]">) {
  const products = await getProducts();
  const slug = (await params).slug;
  const product = products.find((x) => x.slug === slug);
  if (!product) notFound();
  const p = product;
  const related = getRelated(p, products);
  const primary = p.categories[0];

  return (
    <main id="main" className="pd">
      {/* The fragrance stands in its arch on gold; everything about it is read beside it on ivory */}
      <article className="pd-layout">
        <div className="pd-media gold">
          <div className="plate-img arch">
            {/* The file the shop card already loaded paints at once, then the sharp one fades in over it */}
            <Picture className="pd-media-low" src={p.image} alt="" fill sizes={CARD_IMAGE_SIZES} />
            <Picture
              src={p.image}
              alt={`${p.name}, photographed by the house`}
              fill
              preload
              held={false}
              sizes="(max-width: 900px) 80vw, 520px"
            />
          </div>
        </div>

        <div className="pd-info">
          <nav className="pd-crumbs" aria-label="Breadcrumb">
            <Link href="/shop">
              <PendingBar />
              Shop
            </Link>
            {primary && (
              <>
                <span aria-hidden="true">/</span>
                <Link href={`/shop?category=${primary.id}`}>
                  <PendingBar />
                  {primary.label}
                </Link>
              </>
            )}
          </nav>

          <h1 className="display-l">{p.name}</h1>
          <p className="pd-house">
            {p.byline}
            {p.imported && p.byline !== "Imported" && ", imported"}
          </p>
          {p.tagline && <p className="pd-tagline">{p.tagline}</p>}

          <ProductPurchase slug={p.slug} name={p.name} variants={p.variants} soldOut={p.soldOut} />

          {p.intro && <p className="pd-intro">{p.intro}</p>}

          {p.notes && (
            <section className="pd-notes" aria-labelledby="pyramid-title">
              <h2 id="pyramid-title">The notes</h2>
              <dl>
                {TIERS.filter((t) => p.notes![t.key].length).map((t) => (
                  <div key={t.key}>
                    <dt>
                      {t.label}
                      <small>{t.hint}</small>
                    </dt>
                    <dd>{p.notes![t.key].join(", ")}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {p.profile && (
            <section className="pd-notes" aria-labelledby="profile-title">
              <h2 id="profile-title">Scent profile</h2>
              <dl>
                <div>
                  <dt>Profile</dt>
                  <dd>{p.profile.join(", ")}</dd>
                </div>
                {p.mood && (
                  <div>
                    <dt>Mood</dt>
                    <dd>{p.mood}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          <ul className="pd-fams" aria-label="Families">
            {p.categories.map((c) => (
              <li key={c.id}>
                <Link className="tag" href={`/shop?category=${c.id}`}>
                  <PendingBar />
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>

          <p className="pd-studio">
            Want something only you wear?{" "}
            <Link className="text-link" href="/custom-studio">
              <PendingBar />
              Compose your own blend
            </Link>
          </p>
        </div>
      </article>

      {related.length > 0 && (
        <section className="section wrap" aria-labelledby="related-title">
          <div className="section-head" data-reveal>
            <h2 id="related-title" className="display-l">
              From the same family
            </h2>
          </div>
          <ul className="product-grid product-grid-4" data-reveal>
            {related.map((r) => (
              <li key={r.slug}>
                <ProductCard product={toCard(r)} sizes="(max-width: 640px) 50vw, (max-width: 1100px) 25vw, 300px" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
