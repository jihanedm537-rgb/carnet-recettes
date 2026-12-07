/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  // ffmpeg sert à extraire des images des vidéos TikTok / Instagram (route /api/import)
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: { "/api/import": ["./node_modules/ffmpeg-static/ffmpeg*"] },
};

export default nextConfig;
