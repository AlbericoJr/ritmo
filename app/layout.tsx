import type { Metadata } from "next"
import "./globals.css"
export const metadata: Metadata = {
  metadataBase: new URL("https://ritmo-seven-sage.vercel.app"),
  applicationName: "Ritmo",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Ritmo" },
  title: "Ritmo — um dia de cada vez",
  description:
    "Pequenos hábitos, grandes mudanças. Organize sua rotina e acompanhe cada passo com o Ritmo.",
  openGraph: {
    type: "website",
    url: "https://ritmo-seven-sage.vercel.app/",
    title: "Ritmo — um dia de cada vez",
    description:
      "Pequenos hábitos, grandes mudanças. Organize sua rotina e acompanhe cada passo com o Ritmo.",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Ritmo — um dia de cada vez",
    description:
      "Pequenos hábitos, grandes mudanças. Organize sua rotina e acompanhe cada passo com o Ritmo.",
    images: ["/og-image.jpg"],
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/ritmo-192.png",
  },
}
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body data-ritmo-shell="true">{children}</body>
    </html>
  )
}
