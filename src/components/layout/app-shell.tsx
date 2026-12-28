"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Palette,
  Wallet,
} from "lucide-react";
import { THEMES } from "@/lib/themes";
import { useTheme } from "@/components/theme-provider";
import {
  ModeToggleButton,
  ThemePickerDialog,
} from "@/components/theme-switcher";
import type { SessionUser } from "@/stores/meal-calendar-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export type AppModuleId = "meals" | "activities";

interface AppShellProps {
  activeModule: AppModuleId;
  user: SessionUser;
  mobileTitle: string;
  mobileSubtitle?: ReactNode;
  sidebarSection?: (closeMobileDrawer: () => void) => ReactNode;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS: {
  id: "meals" | "expenses" | "activities";
  label: string;
  href: string | null;
  icon: typeof CalendarDays;
  soon: boolean;
}[] = [
  {
    id: "meals",
    label: "Comidas",
    href: "/meals",
    icon: CalendarDays,
    soon: false,
  },
  {
    id: "activities",
    label: "Actividades",
    href: "/activities",
    icon: CheckSquare,
    soon: false,
  },
  {
    id: "expenses",
    label: "Gastos",
    href: null,
    icon: Wallet,
    soon: true,
  },
];

export function AppShell({
  activeModule,
  user,
  mobileTitle,
  mobileSubtitle,
  sidebarSection,
  onLogout,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [themeDialogOpen, setThemeDialogOpen] = useState(false);
  const { theme } = useTheme();

  const activeTheme = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  const closeDrawer = () => setMobileMenuOpen(false);

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const showLabels = isMobileDrawer || !collapsed;

    return (
      <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
        {/* Brand header */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-sidebar-border px-3 ${
            showLabels ? "justify-between" : "justify-center"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
              <CalendarDays className="h-4 w-4" />
            </div>
            {showLabels && (
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold tracking-tight">
                  Full Daily
                </div>
                <div className="truncate text-[11px] text-muted-foreground">
                  Personal y Familiar
                </div>
              </div>
            )}
          </div>

          {!isMobileDrawer && showLabels && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setCollapsed(true)}
              aria-label="Contraer barra lateral"
              className="text-muted-foreground hover:text-sidebar-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Navigation + Module-specific section */}
        <ScrollArea className="flex-1 px-2.5 py-3">
          {!isMobileDrawer && !showLabels && (
            <div className="mb-3 flex justify-center">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setCollapsed(false)}
                aria-label="Expandir barra lateral"
                className="text-muted-foreground hover:text-sidebar-foreground"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Modules */}
          <div className="space-y-1">
            {showLabels && (
              <div className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Módulos
              </div>
            )}
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeModule;
              const commonClasses = `flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground disabled:opacity-55 disabled:hover:bg-transparent"
              } ${showLabels ? "justify-between" : "justify-center"}`;

              const content = (
                <>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-sidebar-primary" : ""
                      }`}
                    />
                    {showLabels && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>
                  {showLabels && item.soon && (
                    <Badge
                      variant="outline"
                      className="h-5 px-1.5 text-[10px] font-normal"
                    >
                      Pronto
                    </Badge>
                  )}
                </>
              );

              const element =
                item.href && !item.soon ? (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      if (isMobileDrawer) setMobileMenuOpen(false);
                    }}
                    className={commonClasses}
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    disabled
                    className={commonClasses}
                  >
                    {content}
                  </button>
                );

              if (!showLabels) {
                return (
                  <Tooltip key={item.id}>
                    <TooltipTrigger render={element} />
                    <TooltipContent side="right">
                      {item.label}
                      {item.soon ? " (Pronto)" : ""}
                    </TooltipContent>
                  </Tooltip>
                );
              }
              return element;
            })}
          </div>

          {showLabels && sidebarSection && (
            <>
              <Separator className="my-4 bg-sidebar-border" />
              {sidebarSection(closeDrawer)}
            </>
          )}
        </ScrollArea>

        {/* Footer: Theme + User */}
        <div className="shrink-0 border-t border-sidebar-border p-2.5 space-y-2">
          <div
            className={`flex items-center gap-1.5 ${
              showLabels ? "justify-between" : "flex-col"
            }`}
          >
            <Button
              type="button"
              variant="ghost"
              size={showLabels ? "sm" : "icon-sm"}
              onClick={() => {
                if (isMobileDrawer) setMobileMenuOpen(false);
                setThemeDialogOpen(true);
              }}
              aria-label="Abrir selector de temas"
              className={
                showLabels
                  ? "h-8 flex-1 justify-start gap-2 px-2 text-xs"
                  : "h-8 w-8"
              }
            >
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                style={{ backgroundColor: activeTheme.primarySwatch }}
              />
              {showLabels && (
                <span className="truncate">{activeTheme.name}</span>
              )}
            </Button>
            <ModeToggleButton className="h-8 w-8 shrink-0" />
          </div>

          <Separator className="bg-sidebar-border" />

          <div
            className={`flex items-center gap-2 ${
              showLabels ? "justify-between px-1" : "flex-col"
            }`}
          >
            {showLabels && (
              <div className="min-w-0">
                <div className="truncate text-xs font-medium">
                  {user.displayName}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {user.email}
                </div>
              </div>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onLogout}
              aria-label="Cerrar sesión"
              className="shrink-0 text-muted-foreground hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Desktop persistent collapsible sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-sidebar-border transition-[width] duration-200 ${
          collapsed ? "w-[68px]" : "w-64"
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile slide-over sidebar sheet */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-[280px] p-0 border-r border-sidebar-border"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Navegación</SheetTitle>
          </SheetHeader>
          {renderSidebarBody(true)}
        </SheetContent>
      </Sheet>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile sticky top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b bg-background/95 px-3 backdrop-blur-sm lg:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú de navegación"
              className="h-10 w-10 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold leading-tight">
                {mobileTitle}
              </div>
              {mobileSubtitle && (
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  {mobileSubtitle}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setThemeDialogOpen(true)}
              aria-label="Elegir tema de color"
              className="h-10 w-10"
            >
              <Palette className="h-4 w-4" />
            </Button>
            <ModeToggleButton className="h-10 w-10" />
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 px-3 py-4 pb-24 sm:px-5 sm:py-5 lg:px-8 lg:py-6 lg:pb-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>

        {/* Mobile bottom navigation bar */}
        <nav
          aria-label="Navegación móvil principal"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-background/95 backdrop-blur-sm lg:hidden"
        >
          <Link
            href="/meals"
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              activeModule === "meals"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <CalendarDays className="h-5 w-5" />
            <span>Comidas</span>
          </Link>
          <Link
            href="/activities"
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              activeModule === "activities"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <CheckSquare className="h-5 w-5" />
            <span>Actividades</span>
          </Link>
          <button
            type="button"
            disabled
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] text-muted-foreground/60"
          >
            <Wallet className="h-5 w-5" />
            <span>Gastos</span>
          </button>
          <button
            type="button"
            onClick={() => setThemeDialogOpen(true)}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
          >
            <Palette className="h-5 w-5" />
            <span>Temas</span>
          </button>
        </nav>
      </div>

      <ThemePickerDialog
        open={themeDialogOpen}
        onOpenChange={setThemeDialogOpen}
      />
    </div>
  );
}
