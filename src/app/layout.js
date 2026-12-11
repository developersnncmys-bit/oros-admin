import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "OROS Admin",
  description: "Admin console for the OROS 3D printing store",
  icons: {
    icon: "/oros-logo-tm3.svg",
    shortcut: "/oros-logo-tm3.svg",
    apple: "/oros-logo-tm3.svg",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    // browser extensions (Grammarly, ColorZilla, password managers...) inject
    // attributes on <html>/<body> before React hydrates; ignore those diffs
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
