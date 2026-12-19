import type { NextConfig } from "next";
import { SQUARE_IMAGE_HOSTS } from "./lib/square-images";

const nextConfig: NextConfig = {
  images: {
    // AVIF first (smallest), WebP fallback; chosen per request via Accept header.
    formats: ["image/avif", "image/webp"],
    // 31 days. Optimised images have no cache invalidation, so if a source in
    // public/images is replaced, rename the file (or clear .next/cache/images).
    minimumCacheTTL: 2678400,
    // The fragrances' photographs come from the house's Square catalogue
    remotePatterns: SQUARE_IMAGE_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname, pathname: "/**" })),
  },
};

export default nextConfig;
