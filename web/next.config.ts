import type { NextConfig } from "next";

/** Standalone output is for Docker only; Vercel uses its own Next.js deploy pipeline. */
const isVercel = Boolean(process.env.VERCEL);

const nextConfig: NextConfig = {
  ...(isVercel ? {} : { output: "standalone" }),
  // Low-RAM machines: use 1 worker for static generation (avoids build OOM).
  experimental: {
    cpus: 1,
  },
  serverExternalPackages: [
    "playwright",
    "playwright-core",
    "@axe-core/playwright",
    "axe-core",
    "pg",
    "@electric-sql/pglite",
    "@sparticuz/chromium",
  ],
  // The Chromium pack is not imported by JS, so the tracer omits `bin/` unless listed.
  outputFileTracingIncludes: {
    "/api/batch/refresh/stream": [
      "./node_modules/@sparticuz/chromium/bin/**/*",
    ],
    "/api/batch/refresh": ["./node_modules/@sparticuz/chromium/bin/**/*"],
    "/api/scans": ["./node_modules/@sparticuz/chromium/bin/**/*"],
    "/api/worker/scans/[id]/run": [
      "./node_modules/@sparticuz/chromium/bin/**/*",
    ],
  },
};

export default nextConfig;
