import type { Metadata, Viewport } from "next"
import { Nunito } from "next/font/google"
import "./globals.css"

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-nunito",
  display: "swap",
})

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f3ea" },
    { media: "(prefers-color-scheme: dark)", color: "#101711" },
  ],
}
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
const THEME_SCRIPT = `try{if(localStorage.getItem('ritmo.theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={nunito.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body data-ritmo-shell="true">{children}</body>
    </html>
  )
}
