import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/app/theme-context";
import { cn } from "@/lib/utils";

/**
 * Material 3 style pill switch with two modes - light and dark. The active
 * icon sits on the raised thumb; the choice persists in localStorage.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const dark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggleTheme}
      className={cn(
        "relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border border-line bg-surface-muted p-1 transition-colors hover:border-primary-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-1 bottom-1 left-1 size-6 rounded-full border border-primary-line bg-surface shadow-subtle transition-transform duration-200 ease-out",
          dark && "translate-x-6",
        )}
      />
      <span
        aria-hidden
        className={cn(
          "relative z-10 flex size-6 items-center justify-center transition-colors",
          dark ? "text-fg-subtle" : "text-primary",
        )}
      >
        <Sun className="size-3.5" />
      </span>
      <span
        aria-hidden
        className={cn(
          "relative z-10 flex size-6 items-center justify-center transition-colors",
          dark ? "text-primary" : "text-fg-subtle",
        )}
      >
        <Moon className="size-3.5" />
      </span>
    </button>
  );
}
