import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow API routes to handle large file uploads (up to 500MB)
  serverExternalPackages: ["three"],
  experimental: {
    serverActions: {
      bodySizeLimit: "500mb",
    },
  },
};

export default nextConfig;
