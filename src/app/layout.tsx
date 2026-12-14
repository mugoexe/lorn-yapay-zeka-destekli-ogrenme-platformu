import type { Metadata } from "next";
import "@/app/globals.css";
import { tr } from "@/lib/i18n/tr";
import { getOptionalActor } from "@/server/auth/guards";
import { getSidebarPinnedFolders } from "@/features/library/service";
import { ToastProvider } from "@/components/ui/toast";
import { SidebarShell } from "@/components/layout/sidebar-shell";
import { AskLornFab } from "@/components/layout/ask-lorn-fab";

export const metadata: Metadata = {
  title: `${tr.brand.name} — ${tr.brand.tagline}`,
  description: tr.library.subtitle,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const actor = await getOptionalActor();
  const pinnedFolders = await getSidebarPinnedFolders(actor);

  return (
    <html lang="tr" className="dark">
      <body>
        <ToastProvider>
          <SidebarShell actor={actor} pinnedFolders={pinnedFolders}>
            {children}
          </SidebarShell>
          <AskLornFab />
        </ToastProvider>
      </body>
    </html>
  );
}
