import type { NextConfig } from "next";

const produccion = process.env.NODE_ENV === "production";

const encabezados = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(produccion ? [
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    {
      key: "Content-Security-Policy",
      value: [
        "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
        "font-src 'self'", "connect-src 'self'", "media-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
      ].join("; "),
    },
  ] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { unoptimized: true },
  headers: async () => [
    { source: "/(.*)", headers: encabezados },
    // fotos, logos y video casi no cambian: cada navegador los guarda un día en vez de volver a pedirlos en cada visita
    { source: "/img/(.*)", headers: [{ key: "Cache-Control", value: "private, max-age=86400, stale-while-revalidate=604800" }] },
  ],
};

export default nextConfig;
