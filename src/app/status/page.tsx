import type { Metadata } from "next";
import { StatusChecks } from "./status-checks";

export const metadata: Metadata = { title: "Sarvam status | Akhada Live" };

export default function StatusPage() {
  return (
    <main>
      <h1 className="text-2xl font-bold">Sarvam status</h1>
      <p className="mt-2 text-neutral-600">
        Calls each Sarvam product once with a tiny test input. Each run uses a small amount
        of credit.
      </p>
      <StatusChecks />
    </main>
  );
}
