import type { Metadata, Viewport } from "next"
import { Geist_Mono, Inter } from "next/font/google"
import Script from "next/script"

import "./globals.css"
import { Providers } from "@/components/providers"
import { site } from "@/lib/site"

// Inter with its optical-size axis: Fluid Functionalism animates a label's
// weight together with opsz, so it gets bolder without getting wider.
const inter = Inter({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-sans",
})
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: site.title,
  description: site.description,
  applicationName: site.name,
  authors: [site.author],
  creator: site.author.name,
  keywords: [
    "loading orb",
    "moon loader",
    "moon phase",
    "loading animation",
    "React loader",
    "progress indicator",
    "WebGL",
    "shadcn",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: site.name,
    title: site.title,
    description: site.description,
    url: "/",
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "The words 40% done, 40% lit, beside a moon with 40% of its disc in the light",
      },
    ],
  },
  twitter: { card: "summary_large_image", creator: "@sutharjay0" },
}

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${mono.variable} font-sans antialiased`}
      style={{ "--fluid-accent": "#F97316" } as React.CSSProperties}
    >
      <body>
        <Providers>{children}</Providers>
        {/* The token only lets a page send visits, so it can sit in the open. */}
        {process.env.NODE_ENV === "production" && (
          <Script
            src="https://app.kobbe.io/tracker.js"
            data-token="17b60bfe.sVHsDPomyh-yKVHzUVA5Wz0t7wxh_peB"
            data-campaigns="true"
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  )
}
