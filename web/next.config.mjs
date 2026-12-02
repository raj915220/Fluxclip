/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { proxyTimeout: 30 * 60 * 1000 },
};

export default nextConfig;
