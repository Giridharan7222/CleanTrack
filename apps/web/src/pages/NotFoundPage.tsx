import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <p className="text-[11px] font-semibold tracking-wider text-ink-faint uppercase">Error 404</p>
      <h1 className="text-xl font-semibold tracking-tight text-ink">Page not found</h1>
      <p className="max-w-sm text-[13px] text-ink-muted">
        The page you are looking for does not exist or has been moved.
      </p>
      {/* A link, styled to match the primary button — nesting an anchor inside a
          <button> would be invalid markup and confuse assistive technology. */}
      <Link
        to="/equipment"
        className="mt-2 inline-flex h-9 items-center justify-center rounded-[--radius-control] border border-primary bg-primary px-3.5 text-sm font-medium text-white transition-colors hover:bg-primary-hover"
      >
        Back to equipment
      </Link>
    </div>
  );
}
