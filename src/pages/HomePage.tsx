import { useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, RefreshCw, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { listProducts } from "../api/wishlist";
import { BrandMark } from "../components/BrandMark";
import { ProductCard } from "../components/ProductCard";
import { ProductGridSkeleton } from "../components/ProductGridSkeleton";
import { getConfig } from "../config/env";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useIntersectionObserver } from "../hooks/useIntersectionObserver";
import type { Product } from "../types/wishlist";

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = (searchParams.get("code") ?? "").toUpperCase();
  const [codeInput, setCodeInput] = useState(initialCode);
  const debouncedCode = useDebouncedValue(codeInput.trim().toUpperCase(), 300);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const { pageSize } = getConfig();

  // Keep URL query param ?code=... synchronized with debounced search.
  useEffect(() => {
    const currentUrlCode = (searchParams.get("code") ?? "").toUpperCase();
    if (debouncedCode === currentUrlCode) return;

    const next = new URLSearchParams(searchParams);
    if (debouncedCode) {
      next.set("code", debouncedCode);
    } else {
      next.delete("code");
    }
    setSearchParams(next, { replace: true });
  }, [debouncedCode, searchParams, setSearchParams]);

  // Press "/" to quickly focus search bar on desktop.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Show floating back-to-top button after scrolling down.
  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 560);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const {
    data,
    error,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetchingNextPage,
    isFetchNextPageError,
    isLoading,
    refetch,
  } = useInfiniteQuery({
    queryKey: ["products", debouncedCode, pageSize],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      listProducts(pageParam, pageSize, debouncedCode || undefined, signal),
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    staleTime: 60_000,
  });

  // Deduplicate items across pages in case new products shift offsets while browsing.
  const products = useMemo<Product[]>(() => {
    if (!data?.pages) return [];
    const seen = new Set<string>();
    const combined: Product[] = [];
    for (const page of data.pages) {
      for (const item of page.items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          combined.push(item);
        }
      }
    }
    return combined;
  }, [data]);

  const totalCount = data?.pages[0]?.total ?? 0;

  const sentinelRef = useIntersectionObserver({
    enabled: Boolean(hasNextPage) && !isFetchingNextPage && !isFetchNextPageError,
    onIntersect: () => {
      void fetchNextPage();
    },
    rootMargin: "500px",
  });

  const handleClearSearch = () => {
    setCodeInput("");
    searchInputRef.current?.focus();
  };

  return (
    <main id="main-content" className="mx-auto min-h-[calc(100vh-5rem)] max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="mb-8 border-b border-neutral-200 pb-6 sm:mb-10"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="flex items-center">
            <Link
              to="/"
              aria-label="Wish"
              className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
            >
              <BrandMark />
            </Link>
          </h1>

          <div className="w-full sm:max-w-xs md:max-w-sm">
            <label htmlFor="product-code-search" className="sr-only">
              Search by product code
            </label>
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-neutral-400"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="product-code-search"
                name="code"
                type="search"
                autoComplete="off"
                spellCheck={false}
                maxLength={32}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Search by code (e.g. KURTI101)…"
                className="w-full border border-neutral-300 bg-white py-2.5 pl-10 pr-16 font-mono text-base tracking-wider text-neutral-950 placeholder:font-sans placeholder:text-sm placeholder:tracking-normal placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-xs sm:placeholder:text-xs"
              />
              {codeInput ? (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                  className="absolute right-2 rounded p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <kbd
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 hidden border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-mono text-[10px] text-neutral-400 sm:inline-block"
                >
                  /
                </kbd>
              )}
            </div>
          </div>
        </div>

        {!isLoading && !isError && (
          <div className="mt-4 flex items-center justify-between text-xs text-neutral-500">
            <span className="tabular-nums">
              {debouncedCode ? (
                <>
                  <strong className="font-medium text-neutral-950">{totalCount}</strong>{" "}
                  {totalCount === 1 ? "result" : "results"} for{" "}
                  <span translate="no" className="font-mono font-medium text-neutral-950">
                    {debouncedCode}
                  </span>
                </>
              ) : (
                <>
                  <strong className="font-medium text-neutral-950">{totalCount}</strong>{" "}
                  {totalCount === 1 ? "item" : "items"}
                </>
              )}
            </span>
          </div>
        )}
      </motion.section>

      {isLoading ? (
        <ProductGridSkeleton count={8} />
      ) : isError && products.length === 0 ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center border border-neutral-200 bg-neutral-50 px-6 py-16 text-center"
        >
          <h2 className="text-base font-semibold text-neutral-950">
            Unable to load products
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-neutral-600">
            {error instanceof Error
              ? error.message
              : "Check your connection and try again."}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-5 inline-flex items-center gap-2 border border-neutral-950 bg-neutral-950 px-4 py-2 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : products.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center border border-neutral-200 bg-neutral-50 px-6 py-20 text-center"
        >
          <p className="font-mono text-xs tracking-widest text-neutral-400 uppercase">
            Empty
          </p>
          <h2 className="mt-2 text-lg font-semibold text-neutral-950">
            {debouncedCode ? `No products match “${debouncedCode}”` : "No products yet"}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-neutral-600">
            {debouncedCode
              ? "Double-check the product code or clear your search to view the full archive."
              : "Products added by the admin will appear here automatically."}
          </p>
          {debouncedCode && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="mt-5 border border-neutral-950 bg-neutral-950 px-4 py-2 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
            >
              Clear Search
            </button>
          )}
        </motion.div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
            {products.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                index={index}
                priority={index < 4}
              />
            ))}
          </div>

          {/* Google-image-search style auto-load sentinel */}
          <div ref={sentinelRef} className="mt-10">
            {isFetchingNextPage && (
              <div className="space-y-6">
                <ProductGridSkeleton count={4} />
                <p
                  aria-live="polite"
                  className="text-center font-mono text-xs tracking-widest text-neutral-500 uppercase"
                >
                  Loading more…
                </p>
              </div>
            )}

            {isFetchNextPageError && (
              <div
                role="alert"
                className="flex flex-col items-center justify-center gap-3 border border-neutral-200 bg-neutral-50 py-6 text-center"
              >
                <p className="text-xs text-neutral-600">
                  Couldn’t load additional products.
                </p>
                <button
                  type="button"
                  onClick={() => void fetchNextPage()}
                  className="inline-flex items-center gap-1.5 border border-neutral-950 bg-neutral-950 px-3.5 py-1.5 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Load More
                </button>
              </div>
            )}

            {!hasNextPage && !isFetchingNextPage && (
              <div className="flex items-center gap-4 pt-4">
                <div className="h-px flex-1 bg-neutral-200" />
                <span className="font-mono text-[11px] tracking-widest text-neutral-400 uppercase tabular-nums">
                  End of archive · {products.length}
                </span>
                <div className="h-px flex-1 bg-neutral-200" />
              </div>
            )}
          </div>
        </>
      )}

      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Scroll back to top"
            className="fixed bottom-6 right-5 z-30 flex h-10 w-10 items-center justify-center border border-neutral-950 bg-neutral-950 text-white shadow-md transition-colors hover:bg-white hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 sm:right-8"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </main>
  );
}
