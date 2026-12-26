import type { NextConfig } from 'next';
const config:NextConfig={
 turbopack:{root:process.cwd()},
 experimental:{serverActions:{bodySizeLimit:'6mb'}},
};
export default config;
