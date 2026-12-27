/** @type {import('next').NextConfig} */
export default {
  basePath: '/assinaturas',
  poweredByHeader: false,
  async redirects() {
    return [{ source: '/', destination: '/assinaturas', basePath: false, permanent: false }];
  },
  async rewrites() {
    return { beforeFiles: [
      { source: '/', destination: '/index.html' },
      { source: '/lista', destination: '/assinaturas.html' },
    ] };
  },
  async headers() {
    return ['/', '/:path*'].map((source) => ({
      source,
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    }));
  },
};
