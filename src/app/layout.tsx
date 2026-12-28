import type { Metadata } from "next";
import { ToastProvider } from "@/components/Toast";
import "./globals.css";
import "./admin.css";

export const metadata: Metadata = {
  title: "ESR Admin",
  description: "Manage the ESR restaurant network: restaurants, offers, restaurant logins and moderation.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
