import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 is a native module: keep it out of the server bundle.
  serverExternalPackages: ["better-sqlite3"],

  // Ship the seeded demo database with the serverless output. It is created by
  // the `prebuild` script and copied to /tmp at cold start (see db/client.ts).
  outputFileTracingIncludes: {
    "/**": ["./data/roster.db"],
  },
};

export default nextConfig;
