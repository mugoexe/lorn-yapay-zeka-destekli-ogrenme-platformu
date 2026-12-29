import type { Metadata, Viewport } from "next";
import "@/app/globals.css";
import { tr } from "@/lib/i18n/tr";
import { getOptionalActor } from "@/server/auth/guards";
import { getSidebarPinnedFolders } from "@/features/library/service";
import { getUnreadNotificationCount } from "@/features/social/notifications-service";
import { ToastProvider } from "@/components/ui/toast";
import { SidebarShell } from "@/components/layout/sidebar-shell";
import { PwaLifecycleManager } from "@/components/pwa/pwa-manager";

export const metadata: Metadata = {
  title: `${tr.brand.name} V3 — ${tr.brand.tagline}`,
  description: tr.library.subtitle,
  manifest: "/manifest.webmanifest?v=paper-1",
  icons: {
    icon: "/icons/lorn-icon.svg?v=paper-1",
    apple: "/icons/lorn-icon.svg?v=paper-1",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "LORN",
  },
};

export const viewport: Viewport = {
  themeColor: "#F2EFE9",
};

// Resolve previous dark choices before first paint. Other values use warm paper.
// Keep the stored value until the user explicitly selects a theme.
const THEME_INIT_SCRIPT = `(function(){
  try {
    var t=localStorage.getItem("lorn-theme");
    if(t==="paper-dark" || t==="slate" || t==="midnight"){
      document.documentElement.dataset.theme="paper-dark";
      document.documentElement.classList.add("dark");
    }
  } catch(e) {}
})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const actor = await getOptionalActor();
  const [pinnedFolders, unreadCount] = await Promise.all([
    getSidebarPinnedFolders(actor),
    getUnreadNotificationCount(actor),
  ]);

  return (
    <html lang="tr" data-theme="paper" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ToastProvider>
          <SidebarShell
            actor={actor}
            pinnedFolders={pinnedFolders}
            unreadNotificationCount={unreadCount}
          >
            {children}
          </SidebarShell>
          <PwaLifecycleManager />
        </ToastProvider>
      </body>
    </html>
  );
}
