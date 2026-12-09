import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Plataforma de Inclusão",
    template: "%s · Plataforma de Inclusão",
  },
  description: "AEE · Colégio Ranieri",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-fundo text-texto">
        {children}
      </body>
    </html>
  );
}
