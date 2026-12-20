import type { Metadata } from "next";
import Dashboard from "./Dashboard";

export const metadata: Metadata = { title: "Alibi · Playtest results", robots: { index: false } };

export default function AdminPage() {
  return <Dashboard />;
}
