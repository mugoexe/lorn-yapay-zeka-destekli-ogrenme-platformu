import type { Metadata } from "next";
import "@/app/globals.css";
import { tr } from "@/lib/i18n/tr";
import { ToastProvider } from "@/components/ui/toast";
import { SidebarShell } from "@/components/layout/sidebar-shell";
import { AskLornFab } from "@/components/layout/ask-lorn-fab";

export const metadata: Metadata = {
  title: `${tr.brand.name} — ${tr.brand.tagline}`,
  description: tr.library.subtitle,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="dark">
      <body>
        <ToastProvider>
          <SidebarShell>{children}</SidebarShell>
          <AskLornFab />
        </ToastProvider>
      </body>
    </html>
  );
}

