import type { UserRole } from "@playground/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AppSidebar } from "./AppSidebar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/widgets",
  useRouter: () => ({}),
}));
vi.mock("@/contexts/NotificationsContext", () => ({
  useNotifications: () => ({ isOpen: false, toggle: vi.fn(), unreadCount: 0 }),
}));
vi.mock("@/contexts/SidebarContext", () => ({
  useSidebar: () => ({ isCollapsed: false, setIsCollapsed: vi.fn() }),
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

const NAVIGATION_PATHS = [
  "/workflow",
  "/documents",
  "/translations",
  "/users",
  "/widgets",
];

const visiblePaths = (userRole: UserRole) => {
  const html = renderToStaticMarkup(<AppSidebar userRole={userRole} />);
  return NAVIGATION_PATHS.filter((path) => html.includes(`href="${path}"`));
};

describe("AppSidebar", () => {
  it.each<[UserRole, string[]]>([
    ["admin", NAVIGATION_PATHS],
    ["editor", ["/documents", "/translations"]],
    ["translator", ["/translations"]],
    ["business", ["/widgets"]],
  ])("shows %s only its own entries", (role, expected) => {
    expect(visiblePaths(role)).toEqual(expected);
  });
});
