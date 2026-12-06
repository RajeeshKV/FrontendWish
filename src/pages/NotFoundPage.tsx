import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";

export function NotFoundPage() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[calc(100vh-8.5rem)] max-w-7xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6 lg:px-8"
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md border border-neutral-200 bg-white p-8 sm:p-12"
      >
        <p className="font-mono text-xs tracking-[0.25em] text-neutral-400 uppercase">
          Error 404
        </p>

        <div className="my-5 flex items-center justify-center">
          <span className="text-7xl font-bold tracking-tighter text-neutral-950 sm:text-8xl tabular-nums">
            404
          </span>
        </div>

        <h1 className="text-balance text-xl font-semibold tracking-tight text-neutral-950">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          The page you requested does not exist or may have moved from the Wish
          archive.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 border border-neutral-950 bg-neutral-950 px-5 py-2.5 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Wish
          </Link>
        </div>
      </motion.div>
    </main>
  );
}
