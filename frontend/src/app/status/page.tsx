"use client";

import { useState } from "react";
import { checkProducts, type ProductStatus } from "@/lib/api";

/** For the team and evaluators: tests each Sarvam product once. */
export default function StatusPage() {
  const [results, setResults] = useState<ProductStatus[]>([]);
  const [problem, setProblem] = useState("");
  const [checking, setChecking] = useState(false);

  async function run() {
    setChecking(true);
    setProblem("");
    setResults([]);
    try {
      setResults(await checkProducts());
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "The check did not finish.");
    }
    setChecking(false);
  }

  return (
    <>
      <h1 className="headline pt-5">Sarvam status</h1>
      <p className="mt-2 text-muted">Calls each Sarvam product once with a tiny input. This uses a little credit.</p>
      <button
        type="button"
        onClick={run}
        disabled={checking}
        className="press mt-5 min-h-15 rounded-[20px] bg-clay px-5 text-xl font-extrabold text-white disabled:bg-muted"
      >
        {checking ? "Checking…" : "Run checks"}
      </button>
      <div aria-live="polite">
        {problem && <p className="mt-5 font-bold text-clay">{problem}</p>}
        <ul className="mt-4 divide-y divide-line">
          {results.map(({ product, model, ok, detail, ms }) => (
            <li key={`${product} ${model}`} className="py-4">
              <div className="flex items-center justify-between gap-3">
                <p>
                  <span className="font-bold">{product}</span> <span className="text-muted">{model}</span>
                </p>
                <p className={`shrink-0 rounded-full px-3 py-1 font-bold ${ok ? "bg-green text-white" : "bg-clay text-white"}`}>
                  {ok ? "Pass" : "Fail"}, {(ms / 1000).toFixed(1)}s
                </p>
              </div>
              <p className="mt-1 text-muted">{detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
