import Link from "next/link";
import type { ReactNode } from "react";

export function SectionHead({ kicker, title, action }: { kicker: string; title: ReactNode; action?: ReactNode }) {
  return (
    <div className="sectionhead">
      <div>
        <span className="label">{kicker}</span>
        <h2>{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function DataTable({ headers, rows, empty = "No records yet." }: { headers: string[]; rows: ReactNode[][]; empty?: string }) {
  if (!rows.length) return <div className="empty">{empty}</div>;
  return (
    <table>
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A status pill; `tone` picks the colour class (live, paused, expired, …). */
export const Pill = ({ tone, children }: { tone?: string; children: ReactNode }) => (
  <span className={`status ${tone ?? ""}`}>{children}</span>
);

type Params = Record<string, string | undefined>;

export function hrefWith(base: string, params: Params, changes: Params) {
  const q = new URLSearchParams();
  Object.entries({ ...params, ...changes }).forEach(([k, v]) => {
    if (v) q.set(k, v);
  });
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

export function Pagination({ base, params, page, pageSize, total }: { base: string; params: Params; page: number; pageSize: number; total: number }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav className="pager" aria-label="Pagination">
      <span>
        Showing {from}–{to} of {total}
      </span>
      <div>
        <Link className="outline" aria-disabled={page <= 1} href={hrefWith(base, params, { page: page > 2 ? String(page - 1) : undefined })}>
          ← Previous
        </Link>
        <span style={{ alignSelf: "center" }}>
          Page {page} of {pages}
        </span>
        <Link className="outline" aria-disabled={page >= pages} href={hrefWith(base, params, { page: String(Math.min(pages, page + 1)) })}>
          Next →
        </Link>
      </div>
    </nav>
  );
}

/** Horizontal bars: label, bar, value. */
export function HBars({ items, format = (n: number) => String(n), empty = "No activity yet." }: { items: { label: string; value: number }[]; format?: (n: number) => string; empty?: string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (!items.length || max === 0) return <p className="muted">{empty}</p>;
  return (
    <div className="hbars">
      {items.map((i) => (
        <div className="hbar" key={i.label}>
          <span title={i.label}>{i.label}</span>
          <span className="track">
            <span className="fill" style={{ display: "block", width: `${(i.value / max) * 100}%` }} />
          </span>
          <b>{format(i.value)}</b>
        </div>
      ))}
    </div>
  );
}

/** Paired vertical columns per period (e.g. claims vs verified by week). */
export function PairedColumns({ items, labels }: { items: { label: string; a: number; b: number }[]; labels: [string, string] }) {
  const max = Math.max(1, ...items.map((i) => Math.max(i.a, i.b)));
  return (
    <div>
      <div className="cols">
        {items.map((i) => (
          <div className="col" key={i.label} title={`${i.label}: ${i.a} ${labels[0].toLowerCase()}, ${i.b} ${labels[1].toLowerCase()}`}>
            <div className="pair">
              <span style={{ height: `${(i.a / max) * 100}%` }} />
              <span className="alt" style={{ height: `${(i.b / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="col-labels">
        {items.map((i) => (
          <small key={i.label}>{i.label}</small>
        ))}
      </div>
      <div className="legend">
        <span>
          <i />
          {labels[0]}
        </span>
        <span>
          <i className="alt" />
          {labels[1]}
        </span>
      </div>
    </div>
  );
}

/** Read a single string search param. */
export const param = (sp: Record<string, string | string[] | undefined>, key: string) => {
  const v = sp[key];
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
};

export const pageParam = (sp: Record<string, string | string[] | undefined>) => Math.max(1, Math.floor(Number(param(sp, "page")) || 1));

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
