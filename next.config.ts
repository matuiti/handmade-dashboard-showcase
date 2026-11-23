import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 旧「材料」ページ（/materials）は「仕入れ先」ページ（/suppliers）に改称した。
  // ブックマーク等の旧URLから開いても迷わないよう転送する（decisions/42参照）。
  async redirects() {
    return [
      { source: '/materials', destination: '/suppliers', permanent: true },
    ];
  },
};

export default nextConfig;
