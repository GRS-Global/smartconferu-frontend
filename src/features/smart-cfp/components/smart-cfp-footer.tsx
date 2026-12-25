import Link from "next/link";

/* Smart CFP's footer. (The header is the website's shared one: @/components/layout/site-header.) */

export function SmartCfpFooter() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto flex max-w-[77.5rem] flex-wrap justify-between gap-4 px-6 py-7 text-sm text-ink-soft sm:px-8">
        <span>© Smartconferu</span>
        <span className="flex flex-wrap gap-5">
          <Link href="/" className="hover:underline">Home</Link>
          <Link href="/terms" className="hover:underline">Terms</Link>
          <Link href="/privacy" className="hover:underline">Privacy</Link>
        </span>
      </div>
    </footer>
  );
}
