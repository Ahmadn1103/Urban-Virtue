import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // AVIF first (smallest), WebP fallback; chosen per request via Accept header.
    formats: ["image/avif", "image/webp"],
    // 31 days. Optimised images have no cache invalidation, so if a source in
    // public/images is replaced, rename the file (or clear .next/cache/images).
    minimumCacheTTL: 2678400,
  },
};

export default nextConfig;
