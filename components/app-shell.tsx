import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { NavLinks, type NavItem } from "@/components/nav-links";
import { MobileNav } from "@/components/mobile-nav";

export function AppShell({
  user,
  nav,
  profileHref,
  children,
}: {
  user: { name: string; role: string };
  nav: NavItem[];
  profileHref: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-surface-soft">
      <header className="sticky top-0 z-40 border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-16 max-w-content items-center justify-between space-x-4 px-4 sm:px-6">
          <div className="flex items-center space-x-6">
            <Link href="/dashboard" className="flex items-center space-x-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/simple-logo-2menit.png"
                alt="2Menit Photobooth Kasir"
                className="h-8 w-auto"
              />
              <span className="hidden text-[15px] font-semibold tracking-display sm:inline">
                2Menit Photobooth Kasir
              </span>
            </Link>
            {/* Inline nav on desktop only */}
            <div className="hidden md:block">
              <NavLinks items={nav} />
            </div>
          </div>
          <div className="flex items-center space-x-2 sm:space-x-3">
            <Link
              href={profileHref}
              className="hidden rounded-md px-2 py-1 text-right transition-colors hover:bg-surface-soft md:block"
              title="Profil saya"
            >
              <p className="text-sm font-semibold leading-tight">{user.name}</p>
              <p className="text-xs text-muted">
                {user.role === "SUPERADMIN"
                  ? "Superadmin"
                  : user.role === "ADMIN"
                    ? "Admin Cabang"
                    : "Crew"}
              </p>
            </Link>
            <ThemeToggle />
            {/* Logout button on desktop; on mobile it lives in the hamburger */}
            <span className="hidden md:inline-flex">
              <LogoutButton />
            </span>
            <MobileNav nav={nav} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-content px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
