import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
