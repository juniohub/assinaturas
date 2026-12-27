/** @type {import('next').NextConfig} */
export default {
  basePath: '/assinaturas',
  poweredByHeader: false,
  async redirects() {
    return [{ source: '/', destination: '/assinaturas', basePath: false, permanent: false }];
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin' },
      ],
    }];
  },
};
