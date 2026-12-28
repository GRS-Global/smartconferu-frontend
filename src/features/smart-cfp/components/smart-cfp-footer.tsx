import Link from "next/link";

/* Smart CFP's footer. (The header is the website's shared one: @/components/layout/site-header.) */

export function SmartCfpFooter() {
  return (
    <footer className="border-t border-border bg-white py-6">
      <div className="mx-auto flex max-w-[77.5rem] flex-wrap justify-between gap-4 px-7 text-sm text-ink-soft">
        <span>© Smartconferu</span>
        <span className="flex flex-wrap gap-[1.125rem]">
          <Link href="/" className="underline">Home</Link>
          <Link href="/terms" className="underline">Terms</Link>
          <Link href="/privacy" className="underline">Privacy</Link>
        </span>
      </div>
    </footer>
  );
}
