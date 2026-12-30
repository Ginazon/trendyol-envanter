import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Yedek geri yükleme için; Vercel sınırı 4,5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
