"use client";

import { canManageWidgets, isAdmin } from "@playground/shared-types";
import {
  AppLogo,
  Avatar,
  BoutonMenu,
  Button,
  NotificationButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Sidebar,
} from "@playground/ui";
import {
  RiAccountCircleLine,
  RiCodeSSlashLine,
  RiDownloadLine,
  RiFileTextLine,
  RiLogoutBoxRLine,
  RiTranslate2,
} from "@playground/ui/icons";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useNotifications } from "@/contexts/NotificationsContext";
import { useSidebar } from "@/contexts/SidebarContext";
import { createClient } from "@/lib/supabase/client";

export interface AppSidebarProps {
  userRole?: string | null;
  userEmail?: string | null;
  avatarUrl?: string;
}

/** Sidebar de navigation globale. État replié/déplié persisté en cookie, lu côté serveur → zéro flash. */
export function AppSidebar({
  userRole,
  userEmail,
  avatarUrl,
}: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isCollapsed, setIsCollapsed } = useSidebar();
  const {
    isOpen: isNotificationsOpen,
    toggle: toggleNotifications,
    unreadCount,
  } = useNotifications();

  const handleToggle = () => setIsCollapsed(!isCollapsed);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh(); // Invalide le cache RSC pour éviter des données de session stale
    router.push("/login");
  };

  const userIsAdmin = isAdmin(userRole);
  const isTranslator = userRole === "translator";
  const isBusiness = userRole === "business";

  const userAvatar = (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Menu utilisateur"
          className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-action-high-blue-france)]"
        >
          <Avatar
            displayName={userEmail ?? undefined}
            avatarUrl={avatarUrl}
            className="size-12"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        className="w-48 p-2"
      >
        <Button
          variant="quatrieme"
          size="sm"
          leftIcon={RiLogoutBoxRLine}
          onClick={handleLogout}
          className="w-full justify-start"
        >
          Se déconnecter
        </Button>
      </PopoverContent>
    </Popover>
  );

  const logo = (
    <AppLogo
      image={
        <Image
          src="/logo-ri.svg"
          alt="BOMO"
          width={24}
          height={24}
          className="h-6 w-6"
        />
      }
      title="BOMO"
      collapsed={isCollapsed}
      href="/"
      linkComponent={Link}
    />
  );

  return (
    <Sidebar
      isCollapsed={isCollapsed}
      onToggle={handleToggle}
      logo={logo}
      userAvatar={userAvatar}
      notifications={
        <NotificationButton
          unreadCount={unreadCount}
          open={isNotificationsOpen}
          onClick={toggleNotifications}
        />
      }
    >
      {userIsAdmin && (
        <BoutonMenu
          icon={RiDownloadLine}
          label="Importer"
          active={pathname === "/workflow"}
          iconOnly={isCollapsed}
          href="/workflow"
          linkComponent={Link}
        />
      )}

      {!isTranslator && !isBusiness && (
        <BoutonMenu
          icon={RiFileTextLine}
          label="Fiches"
          active={pathname?.startsWith("/documents") ?? false}
          iconOnly={isCollapsed}
          href="/documents"
          linkComponent={Link}
        />
      )}

      {!isBusiness && (
        <BoutonMenu
          icon={RiTranslate2}
          label="Espace de traduction"
          active={pathname === "/translations"}
          iconOnly={isCollapsed}
          href="/translations"
          linkComponent={Link}
        />
      )}

      {userIsAdmin && (
        <BoutonMenu
          icon={RiAccountCircleLine}
          label="Utilisateurs"
          active={pathname === "/users"}
          iconOnly={isCollapsed}
          href="/users"
          linkComponent={Link}
        />
      )}

      {canManageWidgets(userRole) && (
        <BoutonMenu
          icon={RiCodeSSlashLine}
          label="Widgets"
          active={pathname?.startsWith("/widgets") ?? false}
          iconOnly={isCollapsed}
          href="/widgets"
          linkComponent={Link}
        />
      )}
    </Sidebar>
  );
}
