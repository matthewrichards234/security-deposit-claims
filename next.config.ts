import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/tracking-number/[trackingNumber]": [
      "./node_modules/pdfjs-dist/**/*",
      "./node_modules/.pnpm/pdfjs-dist@*/node_modules/pdfjs-dist/**/*",
      "./node_modules/@tesseract.js-data/eng/**/*",
      "./node_modules/.pnpm/@tesseract.js-data+eng@*/node_modules/@tesseract.js-data/eng/**/*",
      "./node_modules/tesseract.js/**/*",
      "./node_modules/tesseract.js-core/**/*",
      "./node_modules/@napi-rs/canvas/**/*",
      "./node_modules/@napi-rs/canvas-linux-x64-gnu/**/*",
      "./node_modules/unpdf/dist/**/*",
      "./node_modules/.pnpm/unpdf@*/node_modules/unpdf/dist/**/*",
    ],
  },
  serverExternalPackages: [
    "@napi-rs/canvas",
    "@tesseract.js-data/eng",
    "pdfjs-dist",
    "tesseract.js",
    "tesseract.js-core",
    "unpdf",
  ],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
