import type { NextConfig } from "next";
import { SQUARE_IMAGE_HOSTS } from "./lib/square-images";

const nextConfig: NextConfig = {
  // The Events page was folded into the portfolio (22 Dec 2026)
  redirects: async () => [{ source: "/events", destination: "/culture", permanent: false }],
  images: {
    // AVIF first (smallest), WebP fallback; chosen per request via Accept header.
    formats: ["image/avif", "image/webp"],
    // The widths a picture can be asked for. Fewer than Next's own sixteen, and none wider than
    // the photographs themselves (1800 px): every width is a copy the optimiser has to make the
    // first time someone asks for it, and a visitor waits while it does. These ten cover what the
    // pages' `sizes` come to on a phone, a tablet and a desktop, at up to three device pixels.
    deviceSizes: [640, 828, 1080, 1440, 1920],
    imageSizes: [64, 128, 256, 384, 512],
    // 31 days. Optimised images have no cache invalidation, so if a source in
    // public/images is replaced, rename the file (or clear .next/cache/images).
    minimumCacheTTL: 2678400,
    // The fragrances' photographs come from the house's Square catalogue
    remotePatterns: SQUARE_IMAGE_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname, pathname: "/**" })),
  },
};

export default nextConfig;
