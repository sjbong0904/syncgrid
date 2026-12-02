import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        // Share links used to live on "/". The viewer is now at "/watch";
        // query params (the shared setup) are passed through automatically.
        source: "/",
        has: [{ type: "query", key: "v" }],
        destination: "/watch",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
