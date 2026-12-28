"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS: [string, string][] = [
  ["/overview", "Overview"],
  ["/restaurants", "Restaurants"],
  ["/offers", "Offers"],
  ["/restaurant-users", "Restaurant users"],
  ["/discounts", "Discounts"],
  ["/reviews", "Reviews"],
  ["/analytics", "Analytics"],
  ["/diners", "Diners"],
];

export function AdminSidebar() {
  const pathname = usePathname();
  return (
    <aside className="sidebar" aria-label="Admin navigation">
      <p className="label" style={{ color: "#f4b6b9" }}>
        ESR ADMIN
      </p>
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className={pathname === href || pathname.startsWith(href + "/") ? "active" : ""}>
          {label}
        </Link>
      ))}
      <form action="/auth/signout" method="post">
        <button className="link-button">Sign out</button>
      </form>
    </aside>
  );
}
