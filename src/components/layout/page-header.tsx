import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export interface Crumb {
  label: string;
  href?: string;
  /** A crumb that switches a view inside the page instead of going to another address. */
  onClick?: () => void;
  /** The last crumb of a Conference Settings page: semibold, navy (the prototype's current-page crumb there). */
  strong?: boolean;
}

interface PageHeaderProps {
  title: string;
  breadcrumbs?: Crumb[];
  actions?: ReactNode;
  /** Tight on phones too. From 640px every page header has the tight sizes, so this only changes narrower screens. */
  compact?: boolean;
}

/** Page title on the canvas (no white bar) with an optional breadcrumb and right-aligned actions. */
export function PageHeader({ title, breadcrumbs, actions, compact = false }: PageHeaderProps) {
  return (
    <div className={`flex flex-wrap items-end justify-between gap-x-4 gap-y-2 px-4 pb-0 sm:px-8 ${compact ? "pt-3" : "pt-6 max-sm:gap-y-3"} sm:pt-4`}>
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className={compact ? "mb-0.5" : "mb-1.5 sm:mb-0.5"}>
            <ol className={`flex flex-wrap items-center gap-1 max-sm:gap-y-2 font-medium text-ink-muted ${compact ? "text-xs" : "text-[0.8125rem] sm:text-xs"}`}>
              {breadcrumbs.map((c, i) => {
                const last = i === breadcrumbs.length - 1;
                return (
                  <li key={c.label} className="flex items-center gap-1">
                    {c.onClick && !last ? (
                      <button type="button" onClick={c.onClick} className="cursor-pointer underline-offset-2 transition-colors hover:text-primary hover:underline">{c.label}</button>
                    ) : c.href && !last ? (
                      <Link href={c.href} className="underline-offset-2 transition-colors hover:text-primary hover:underline">{c.label}</Link>
                    ) : (
                      <span aria-current={last ? "page" : undefined} className={last && c.strong ? "font-semibold text-navy" : undefined}>{c.label}</span>
                    )}
                    {!last && <ChevronRight size="0.75rem" className="shrink-0" aria-hidden="true" />}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
        <h1 className={`text-balance font-extrabold leading-tight tracking-[-0.02em] text-navy ${compact ? "text-[1.25rem]" : "text-[1.5rem] sm:text-[1.25rem]"}`}>{title}</h1>
      </div>
      {actions}
    </div>
  );
}
