import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { clearAuth } from "../api/client";

// Ensure Vite env defaults exist during test runs.
vi.stubEnv("VITE_API_BASE", "http://localhost:5080");
vi.stubEnv("VITE_PAGE_SIZE", "20");

afterEach(() => {
  cleanup();
  clearAuth();
  vi.restoreAllMocks();
});
