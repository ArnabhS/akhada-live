import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  // Built to plain files and served by nginx. The backend is a separate service.
  output: isDev ? undefined : "export",
  images: { unoptimized: true },
  // `npm run dev` has no nginx, so it forwards /api itself.
  rewrites: isDev
    ? async () => [
        {
          source: "/api/:path*",
          destination: `${process.env.BACKEND_URL ?? "http://localhost:8000"}/api/:path*`,
        },
      ]
    : undefined,
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
