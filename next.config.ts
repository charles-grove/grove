import type { NextConfig } from 'next';

// A build writes plain files to dist/, so the engine can serve them without a second Node process on the server.
const live = process.env.NODE_ENV === 'production';
const config: NextConfig = live ? { output: 'export', distDir: 'dist' } : { rewrites: async () => [{ source: '/api/:path*', destination: 'http://127.0.0.1:8787/api/:path*' }] };
export default config;
