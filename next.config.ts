import type { NextConfig } from "next";

const api = process.env.API_PROXY_URL ?? "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  // Same address for pages and data, so sign-in cookies stay first-party and phones on the network work too.
  rewrites: () => [{ source: "/api/:path*", destination: `${api}/api/:path*` }],
  // Lets phones and other computers on the office network open the dev server.
  allowedDevOrigins: ["192.168.0.*"],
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
