import type { Metadata, Viewport } from "next";
import "./globals.css";

// CSS variable for the font, using a system font stack as fallback
const interVariable = "font-sans";

export const metadata: Metadata = {
  title: "Smart Vehicle Insurance",
  description: "AI-powered vehicle insurance platform — damage detection, claims management, and policy automation",
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${interVariable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
