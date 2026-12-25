"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";

/* An icon-only button with its name shown on hover and keyboard focus (and read out by screen readers). `side` puts the tip where a
   scrolling table does not clip it: "left" in table rows, "bottom" in toolbars. */

const TIP_SIDE = {
  left: "right-full top-1/2 mr-2 -translate-y-1/2",
  bottom: "right-0 top-full mt-1.5",
} as const;

export function IconButton({ icon: Icon, label, tip, onClick, href, disabled = false, primary = false, badge, side = "left", size = "md" }: {
  icon: LucideIcon;
  /** What it does, for screen readers (and the tip when `tip` is not given). */
  label: string;
  /** The words shown on hover, when they differ from the label (e.g. why it is greyed out). */
  tip?: string;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  primary?: boolean;
  /** A small count in the corner (e.g. the receipts chosen). */
  badge?: number;
  side?: keyof typeof TIP_SIDE;
  size?: "md" | "lg";
}) {
  const box = size === "lg" ? "h-10 w-10" : "h-9 w-9";
  const look = primary
    ? "border-primary bg-primary text-white enabled:hover:bg-primary-hover"
    : "border-line bg-white text-ink-soft enabled:hover:border-primary-soft-border enabled:hover:bg-primary-soft enabled:hover:text-primary";
  const cls = `relative inline-flex ${box} items-center justify-center rounded-[10px] border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${look}`;
  const inner = (
    <>
      <Icon size={size === "lg" ? 18 : 16} aria-hidden="true" />
      {badge ? <span className="absolute -right-1.5 -top-1.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-danger-ink px-1 text-[0.6563rem] font-extrabold text-white">{badge}</span> : null}
    </>
  );
  return (
    <span className="group relative inline-flex">
      {href && !disabled
        ? <Link href={href} aria-label={label} className={`${cls} hover:border-primary-soft-border hover:bg-primary-soft hover:text-primary`}>{inner}</Link>
        : <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={cls}>{inner}</button>}
      <span role="tooltip" className={`pointer-events-none absolute z-30 hidden whitespace-nowrap rounded-md bg-navy px-2 py-1 text-[0.7188rem] font-semibold text-white shadow-lg group-hover:block group-focus-within:block ${TIP_SIDE[side]}`}>
        {tip ?? label}
      </span>
    </span>
  );
}
