import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, IBM_Plex_Mono, IBM_Plex_Sans, Outfit, Unbounded } from "next/font/google";
import "./estilos.css";
import "./fuentes.css";

const display = Barlow_Condensed({ subsets: ["latin"], adjustFontFallback: false, weight: ["500", "600", "700"], variable: "--fuente-display" });
const body = IBM_Plex_Sans({ subsets: ["latin"], adjustFontFallback: false, weight: ["400", "500", "600"], variable: "--fuente-body" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], adjustFontFallback: false, weight: ["400", "500"], variable: "--fuente-mono" });
const outfit = Outfit({ subsets: ["latin"], adjustFontFallback: false, weight: "300", variable: "--fuente-outfit" });
const unbounded = Unbounded({ subsets: ["latin"], adjustFontFallback: false, weight: "700", variable: "--fuente-unbounded" });
const fuentes = [display, body, mono, outfit, unbounded].map(f => f.variable).join(" ");

export const metadata: Metadata = {
  title: "Pipeline de Xpansión MH",
  icons: { icon: { url: "/img/logo-mh-icono.png", type: "image/png" } },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// antes de pintar, para que no parpadee: tema elegido en este navegador, oscuro por defecto
const TEMA = `try{document.documentElement.dataset.theme=localStorage.getItem("mh-tema")||"dark"}catch(e){document.documentElement.dataset.theme="dark"}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={fuentes} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: TEMA }} /></head>
      <body>{children}</body>
    </html>
  );
}
