"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/ui";
import { desktopNavigationItems } from "@/data/navigation";
import { BrandLogo } from "./BrandLogo";
import { NavigationItem } from "./NavigationItem";
import { useHomeHref, useIsCapoSurface } from "./useHomeHref";
import { useScrollPosition } from "./useScrollPosition";
import { VersionBadge } from "./VersionBadge";

export default function Navbar() {
  const isScrolled = useScrollPosition();
  const pathname = usePathname();
  const homeHref = useHomeHref();
  const isCapoSurface = useIsCapoSurface();
  const items = desktopNavigationItems.map((item) => (item.href === "/" ? { ...item, href: homeHref } : item));

  const getNavbarClasses = () => {
    return `fixed w-full z-50 transition-all duration-300 ${isScrolled ? "navbar-glass" : "bg-transparent"}`;
  };

  return (
    <nav className={getNavbarClasses()} aria-label="Main navigation">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex justify-between w-full">
            <div className="flex items-center space-x-4">
              <BrandLogo />
              {isCapoSurface ? null : <VersionBadge variant="desktop" />}
            </div>

            <div className="hidden sm:ml-6 sm:flex sm:items-center sm:space-x-8">
              {items.map((item) => (
                <NavigationItem key={item.name} item={item} isActive={pathname === item.href} />
              ))}
              <ThemeToggle size="sm" />
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
