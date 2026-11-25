import "./shop.css";

// The shop's stylesheet, shared by the collection and every fragrance page. Nothing here reads a
// cookie, so all of those pages are static and Link prefetches them in full.
export default function ShopLayout({ children }: LayoutProps<"/shop">) {
  return children;
}
