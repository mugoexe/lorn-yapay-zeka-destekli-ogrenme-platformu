import type { Metadata, Viewport } from "next";
import "@/app/globals.css";
import { tr } from "@/lib/i18n/tr";
import { getOptionalActor } from "@/server/auth/guards";
import { getSidebarPinnedFolders } from "@/features/library/service";
import { getUnreadNotificationCount } from "@/features/social/notifications-service";
import { ToastProvider } from "@/components/ui/toast";
import { SidebarShell } from "@/components/layout/sidebar-shell";
import { AskLornFab } from "@/components/layout/ask-lorn-fab";
import { PwaLifecycleManager } from "@/components/pwa/pwa-manager";

export const metadata: Metadata = {
  title: `${tr.brand.name} V3 — ${tr.brand.tagline}`,
  description: tr.library.subtitle,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/lorn-icon.svg",
    apple: "/icons/lorn-icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "LORN",
  },
};

export const viewport: Viewport = {
  themeColor: "#14161B",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('lorn-theme')||'slate';if(['slate','sepia','light','midnight'].indexOf(t)===-1)t='slate';document.documentElement.dataset.theme=t;document.documentElement.classList.toggle('dark',t!=='sepia'&&t!=='light');}catch(e){}})();`;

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
    <html lang="tr" data-theme="slate" className="dark" suppressHydrationWarning>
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
          <AskLornFab isAuthenticated={Boolean(actor)} />
          <PwaLifecycleManager />
        </ToastProvider>
      </body>
    </html>
  );
}
