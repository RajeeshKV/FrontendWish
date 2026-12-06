import { lazy, Suspense } from "react";
import { MotionConfig } from "framer-motion";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Footer } from "./components/Footer";
import { ToastProvider } from "./components/ToastProvider";
import { AuthProvider } from "./context/AuthContext";
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";

const AdminPage = lazy(() =>
  import("./pages/AdminPage").then((mod) => ({ default: mod.AdminPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <div className="flex min-h-screen flex-col bg-white text-neutral-950">
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:bg-neutral-950 focus:px-3 focus:py-1.5 focus:text-xs focus:font-medium focus:text-white"
                >
                  Skip to content
                </a>
                <div className="flex-1">
                  <Suspense
                    fallback={
                      <main className="mx-auto max-w-7xl px-4 py-12 text-center font-mono text-xs tracking-widest text-neutral-400 uppercase">
                        Loading…
                      </main>
                    }
                  >
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/admin" element={<AdminPage />} />
                      <Route
                        path="/admin/login"
                        element={<Navigate to="/admin" replace />}
                      />
                      <Route path="/404" element={<NotFoundPage />} />
                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </Suspense>
                </div>
                <Footer />
              </div>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}

export default App;
