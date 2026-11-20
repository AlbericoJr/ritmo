import type { Metadata } from "next"
import "./globals.css"
export const metadata: Metadata = {
  applicationName: "Ritmo",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Ritmo" },
  title: "Ritmo — um dia de cada vez",
  description:
    "Pequenos hábitos, grandes mudanças. Organize sua rotina e acompanhe cada passo com o Ritmo.",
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
