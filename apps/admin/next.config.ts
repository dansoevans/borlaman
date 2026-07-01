import type { NextConfig } from "next";
import { join } from "node:path";

const nextConfig: NextConfig = {
  outputFileTracingRoot: join(process.cwd(), "../.."),
  transpilePackages: ["@borlaman/shared"]
};

export default nextConfig;
