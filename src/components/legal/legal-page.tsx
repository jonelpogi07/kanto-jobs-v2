import { Link } from 'react-router'
import { PageHeader } from '@/components/layout/app-shell'
import { LEGAL_LINKS, SUPPORT_EMAIL } from '@/lib/legal'

/** Shared frame for the public legal pages. Draft text until a lawyer reviews it. */
export function LegalPage({
  title,
  children,
  updated = '12 December 2026',
}: {
  title: string
  children: React.ReactNode
  updated?: string
}) {
  return (
    <>
      <PageHeader title={title} backTo="/profile" />
      <article className="flex flex-col gap-5 px-4 pt-4 pb-10 text-sm leading-relaxed">
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
          Draft, not legal advice. This text is still under review.
        </p>
        <p className="text-xs text-muted-foreground">Last updated: {updated}</p>
        <div className="flex flex-col gap-4">{children}</div>
        <footer className="mt-2 flex flex-col gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <LegalLinks />
          <p>
            Questions:{' '}
            <a className="font-semibold text-foreground underline" href={`mailto:${SUPPORT_EMAIL}`}>
              {SUPPORT_EMAIL}
            </a>
          </p>
        </footer>
      </article>
    </>
  )
}

/** Inline links to every legal page. */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={className}>
      <ul className="flex flex-wrap gap-x-3 gap-y-1">
        {LEGAL_LINKS.map((link) => (
          <li key={link.to}>
            <Link to={link.to} className="font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function LegalSection({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="text-base font-bold text-foreground">{heading}</h2>
      {children}
    </section>
  )
}

export function LegalList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="flex list-disc flex-col gap-1 pl-5">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  )
}
