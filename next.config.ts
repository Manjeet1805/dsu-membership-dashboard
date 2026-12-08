import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Alte deutsche URLs auf die neuen englischen umleiten (falls noch Lesezeichen existieren)
  async redirects() {
    return [
      { source: "/mitglieder", destination: "/members", permanent: true },
      { source: "/faellig", destination: "/due", permanent: true },
      { source: "/nicht-bezahlt", destination: "/unpaid", permanent: true },
      { source: "/historie", destination: "/history", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
