import type { NextConfig } from "next";

// The website asks /api/..., and Next.js passes it on to the back end (Step 5)
const config: NextConfig = {
  reactStrictMode: true,
  rewrites: async () => [{ source: "/api/:path*", destination: `${process.env.BACK_END ?? "http://127.0.0.1:8000"}/:path*` }],
};
export default config;
