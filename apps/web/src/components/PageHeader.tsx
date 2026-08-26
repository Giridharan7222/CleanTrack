import { Link } from "react-router-dom";
import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
  meta,
}: {
  title: ReactNode;
  description?: string;
  actions?: ReactNode;
  /** Rendered under the title — codes, status chips, counts. */
  meta?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        {meta && <div className="mt-1.5 flex flex-wrap items-center gap-2">{meta}</div>}
        {description && <p className="mt-1 max-w-2xl text-[13px] text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Breadcrumbs({ items }: { items: Array<{ label: string; to?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3">
      <ol className="flex list-none flex-wrap items-center gap-1.5 p-0 text-[13px]">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
              {item.to && !isLast ? (
                <Link to={item.to} className="text-ink-muted hover:text-ink hover:underline">
                  {item.label}
                </Link>
              ) : (
                // The current page is not a link, and is marked as current for
                // assistive technology.
                <span className="font-medium text-ink" aria-current="page">
                  {item.label}
                </span>
              )}
              {!isLast && (
                <span className="text-ink-faint" aria-hidden="true">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
