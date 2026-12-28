import { SECURITY_HEADERS } from "./src/lib/security-headers.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingExcludes: {
    "/*": [
      ".git/**",
      "src-tauri/**",
      "dist/**",
      ".env*",
      "storage/**",
      "prisma/*.db*",
      ".next/cache/**",
      ".next.previous/**",
      "test-results/**",
      "*.log",
    ],
  },
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["unpdf", "isomorphic-dompurify"],
  async headers() {
    return [
      {
        source: "/_next/static/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/(.*)",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;
