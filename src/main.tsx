import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { getConfig } from "./config/env";
import "./index.css";

// Fail fast on missing/invalid build-time environment configuration.
getConfig();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
