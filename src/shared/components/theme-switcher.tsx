"use client";

import { Check, Moon, Palette, Sun } from "lucide-react";
import { THEMES } from "@/shared/lib/themes";
import { useTheme } from "@/shared/components/theme-provider";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";

interface ThemePickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ThemePickerDialog({
  open,
  onOpenChange,
}: ThemePickerDialogProps) {
  const { theme, mode, setTheme, setMode } = useTheme();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-primary" />
            Apariencia y temas
          </DialogTitle>
          <DialogDescription>
            Elige una paleta de colores y cambia entre modo claro y oscuro cuando
            quieras.
          </DialogDescription>
        </DialogHeader>

        {/* Light / Dark segmented control */}
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
          <button
            type="button"
            onClick={() => setMode("light")}
            className={`flex h-9 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors ${
              mode === "light"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sun className="h-4 w-4" />
            Claro
          </button>
          <button
            type="button"
            onClick={() => setMode("dark")}
            className={`flex h-9 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors ${
              mode === "dark"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Moon className="h-4 w-4" />
            Oscuro
          </button>
        </div>

        {/* 10 curated themes grid */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-[55vh] overflow-y-auto pr-0.5">
          {THEMES.map((item) => {
            const isSelected = item.id === theme;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item.id)}
                className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isSelected
                    ? "border-primary bg-primary/8"
                    : "border-border bg-card hover:bg-accent/60"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex shrink-0 items-center -space-x-1">
                    <span
                      className="h-5 w-5 rounded-full border border-black/15"
                      style={{
                        backgroundColor:
                          mode === "dark" ? item.darkSwatch : item.lightSwatch,
                      }}
                    />
                    <span
                      className="h-5 w-5 rounded-full border border-black/15"
                      style={{ backgroundColor: item.primarySwatch }}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">
                      {item.name}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {item.description}
                    </div>
                  </div>
                </div>
                {isSelected && (
                  <Check className="h-4 w-4 shrink-0 text-primary" />
                )}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ModeToggleButton({
  className = "",
}: {
  className?: string;
}) {
  const { mode, toggleMode } = useTheme();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleMode}
      aria-label={mode === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      className={className}
    >
      {mode === "dark" ? (
        <Sun className="h-4 w-4" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
    </Button>
  );
}
