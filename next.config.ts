import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      // Google account avatars returned by OAuth login.
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      // Supabase Storage avatars — served through Next.js image optimizer,
      // never fetched directly from supabase.co by the browser.
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
};

export default nextConfig;
