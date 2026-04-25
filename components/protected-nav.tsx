"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/protected", label: "Dashboard" },
  { href: "/incidents", label: "Incidents" },
  { href: "/tasks", label: "Tasks" },
  { href: "/team", label: "Equipe" },
];

export function ProtectedNav() {
  const pathname = usePathname();

  return (
    <div className="flex flex-wrap items-center gap-2">
      {links.map((link) => {
        const isActive = pathname === link.href;

        return (
          <Link
            key={link.href}
            href={link.href}
            className={[
              "rounded-full px-4 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200",
            ].join(" ")}
          >
            {link.label}
          </Link>
        );
      })}
    </div>
  );
}
