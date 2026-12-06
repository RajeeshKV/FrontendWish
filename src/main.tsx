import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { getConfig } from "./config/env";
import "./index.css";

let configError: string | null = null;
try {
  getConfig();
} catch (err) {
  configError =
    err instanceof Error ? err.message : "Invalid application configuration.";
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {configError ? (
      <main className="flex min-h-screen items-center justify-center bg-white px-4 text-neutral-950">
        <div className="w-full max-w-md border border-neutral-950 bg-white p-8">
          <p className="font-mono text-xs tracking-widest text-neutral-500 uppercase">
            Configuration Error
          </p>
          <h1 className="mt-2 text-lg font-semibold tracking-tight">
            Wish could not start
          </h1>
          <p className="mt-2 text-sm text-neutral-700">{configError}</p>
        </div>
      </main>
    ) : (
      <App />
    )}
  </StrictMode>,
);
