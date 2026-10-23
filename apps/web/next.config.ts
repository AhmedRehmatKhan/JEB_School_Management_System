import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@jeb/shared'],
  devIndicators: false,
};

export default nextConfig;
