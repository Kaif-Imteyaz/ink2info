/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Fabric.js requires these settings to work properly with Next.js
  webpack: (config) => {
    config.externals = [...(config.externals || []), { canvas: 'canvas' }];
    return config;
  },
};

export default nextConfig;
