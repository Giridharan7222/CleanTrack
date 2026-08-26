import { NavLink, Outlet } from "react-router-dom";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { cn } from "@/lib/cn";

/**
 * The application shell: a persistent sidebar and a header, with routed content
 * in between.
 *
 * Navigation lists only what exists. There is no Dashboard entry, because there
 * is no dashboard — an empty nav item that leads to a placeholder would be
 * exactly the kind of decorative surface this product does not need.
 */

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="flex size-7 items-center justify-center rounded-md bg-primary text-white"
        aria-hidden="true"
      >
        <svg viewBox="0 0 20 20" className="size-4" fill="none">
          <path
            d="M4 10.5 8 14.5 16 6"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-ink">CleanTrack</span>
    </div>
  );
}

const NAV_ITEMS = [
  {
    to: "/equipment",
    label: "Equipment",
    icon: (
      <svg viewBox="0 0 20 20" className="size-4" fill="none" aria-hidden="true">
        <path
          d="M3 6.5 10 3l7 3.5v7L10 17l-7-3.5v-7Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="m3 6.5 7 3.5 7-3.5M10 10v7" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
];

/**
 * Shared between the sidebar and the small-screen bar. Only one of the two is
 * ever rendered (the other is `display: none`, so it is also absent from the
 * accessibility tree), which keeps the duplicate `aria-label="Main"` correct.
 */
const navLinkClasses = ({ isActive }: { isActive: boolean }) =>
  cn(
    "flex items-center gap-2.5 rounded-[--radius-control] px-2.5 py-2 text-[13px] font-medium transition-colors",
    isActive
      ? "bg-primary-soft text-primary"
      : "text-ink-muted hover:bg-surface-hover hover:text-ink",
  );

function UserSwitcher() {
  const { users, currentUser, setUser } = useCurrentUser();

  if (!currentUser) return null;

  return (
    <div className="flex items-center gap-2.5">
      <div className="text-right max-sm:hidden">
        <p className="text-[13px] leading-tight font-medium text-ink">{currentUser.name}</p>
        <p className="text-[11px] leading-tight text-ink-faint">{currentUser.role}</p>
      </div>

      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[12px] font-semibold text-primary"
        aria-hidden="true"
      >
        {currentUser.name
          .split(" ")
          .map((part) => part[0])
          .slice(0, 2)
          .join("")}
      </span>

      {/* A real control, not an avatar menu that does nothing: changing it
          changes who the API records as making the next edit. */}
      <label className="sr-only" htmlFor="user-switcher">
        Acting as
      </label>
      <select
        id="user-switcher"
        value={currentUser.id}
        onChange={(event) => setUser(event.target.value)}
        className="h-8 cursor-pointer rounded-[--radius-control] border border-strong bg-surface px-2 text-[13px] text-ink hover:border-ink-faint"
        title="Switch the acting user — audit entries are attributed to this person"
      >
        {users.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-subtle bg-surface px-4 sm:px-5">
        <Logo />
        <UserSwitcher />
      </header>

      {/* On tablet and below the sidebar becomes a horizontal bar above the
          content rather than a drawer — one nav item does not justify a drawer. */}
      <nav aria-label="Main" className="border-b border-subtle bg-surface px-3 py-2 md:hidden">
        <ul className="flex list-none gap-1 p-0">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} className={navLinkClasses}>
                {item.icon}
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex flex-1">
        <aside className="w-52 shrink-0 border-r border-subtle bg-surface px-3 py-4 max-md:hidden">
          <nav aria-label="Main">
            <ul className="flex list-none flex-col gap-0.5 p-0">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className={navLinkClasses}>
                    {item.icon}
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
