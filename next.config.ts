import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/reporte-novedad.html", destination: "/reportar", permanent: false },
    ];
  },
};

export default nextConfig;
