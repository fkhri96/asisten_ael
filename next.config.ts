import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Logo "N" di pojok layar milik mode dev Next.js. Pesan galat tetap muncul.
  devIndicators: false,
  // Tanpa dua sakelar ini, next dev menulis AGENTS.md di folder proyek.
  agentRules: false,
  experimental: { agentUpgrade: false },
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
