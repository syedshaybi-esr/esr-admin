import { Suspense } from "react";
import Link from "next/link";
import { AdminSidebar } from "@/components/AdminSidebar";
import { FlashToast } from "@/components/FlashToast";
import { requireAdmin } from "@/lib/auth";
import { firstName } from "@/lib/format";

const FLASH = { saved: "Saved successfully.", created: "Created successfully.", deleted: "Deleted." };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile, user } = await requireAdmin();
  return (
    <>
      <header>
        <Link href="/overview" className="logo">
          esr<span style={{ color: "#ceaa58" }}>.</span>
          <small>EAT SLEEP REPEAT</small>
        </Link>
        <nav />
        <span className="primary" title={user.email}>
          {firstName(profile.full_name || user.email)} · Admin
        </span>
      </header>
      <main className="wrap">
        <div className="workspace">
          <AdminSidebar />
          <section>{children}</section>
        </div>
      </main>
      <div className="demo">ESR Pakistan · Admin workspace</div>
      <Suspense>
        <FlashToast messages={FLASH} />
      </Suspense>
    </>
  );
}
