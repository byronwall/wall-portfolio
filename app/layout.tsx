import "./global.css";
import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Navbar } from "./components/nav";
import Script from "next/script";
import { Footer } from "./components/footer";
import { baseUrl } from "./sitemap";
import { getOgImageUrl } from "./og-image";
import { DevFeedbackOverlay } from "./components/dev-feedback/dev-feedback-overlay";

const siteTitle = "Byron Wall — Interfaces for data and AI";
const siteDescription =
  "Byron Wall builds interfaces for data and AI. Full Stack Engineer at RelationalAI, based in Indianapolis. Projects include explorEDA and Draftably.";
const defaultOgImage = getOgImageUrl({
  title: siteTitle,
  description: siteDescription,
  section: "Portfolio",
});

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: siteTitle,
    template: "%s | Byron Wall",
  },
  description: siteDescription,
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    url: baseUrl,
    siteName: "Byron Wall",
    locale: "en_US",
    type: "website",
    images: [{ url: defaultOgImage, width: 1200, height: 630, alt: "Byron Wall portfolio" }],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: [defaultOgImage],
  },
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": `${baseUrl}/rss`,
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const gaId = "G-GQQ3NPGZYD";
// Keeps two kinds of visit out of the Analytics numbers:
// - A crawler that opens each page once with an iPhone-sized screen but no iPhone user agent. It sends nothing.
// - Pages that return 404. They send no page view, but a reader who moves on to a real page still counts.
const gaScript = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}(function(){if(screen.width===375&&screen.height===812&&!/iPhone/.test(navigator.userAgent))return;var nav=performance.getEntriesByType("navigation")[0];gtag("js",new Date());gtag("config","${gaId}",nav&&nav.responseStatus===404?{send_page_view:false}:{})})()`;

const cx = (...classes) => classes.filter(Boolean).join(" ");

// Runs before paint so the saved theme (or the OS setting) applies without a flash.
const themeScript = `(function(){try{var s=localStorage.getItem("theme");var d=s?s==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}})()`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cx(
        GeistSans.variable,
        GeistMono.variable
      )}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <div className="site-shell">
          <div className="site-content">
            <Navbar />
            {children}
          </div>
          <Footer />
          {process.env.NODE_ENV === "development" ? <DevFeedbackOverlay /> : null}
          {process.env.NODE_ENV === "production" ? (
            <>
              <Script
                src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
                strategy="afterInteractive"
              />
              <Script id="ga4" strategy="afterInteractive">
                {gaScript}
              </Script>
            </>
          ) : null}
        </div>
      </body>
    </html>
  );
}
