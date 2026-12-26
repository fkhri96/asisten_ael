import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Logo "N" di pojok layar milik mode dev Next.js. Pesan galat tetap muncul.
  devIndicators: false,
  agentRules: false,
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["linkedom", "mammoth", "unpdf"],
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
