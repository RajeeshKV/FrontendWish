import { useMemo, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ExternalLink,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  adminListProducts,
  createProduct,
  deleteProduct,
  importProducts,
  updateProduct,
} from "../api/wishlist";
import { Link } from "react-router-dom";
import { AdminAuthPanel } from "../components/admin/AdminAuthPanel";
import { BulkImportModal } from "../components/admin/BulkImportModal";
import { DeleteConfirmModal } from "../components/admin/DeleteConfirmModal";
import { ProductFormModal } from "../components/admin/ProductFormModal";
import { BrandMark } from "../components/BrandMark";
import { useToast } from "../components/useToast";
import { getConfig } from "../config/env";
import { useAuth } from "../context/useAuth";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useIntersectionObserver } from "../hooks/useIntersectionObserver";
import type { Product, ProductInput } from "../types/wishlist";

const DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

export function AdminPage() {
  const { isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { pageSize } = getConfig();

  const [codeSearch, setCodeSearch] = useState("");
  const debouncedCode = useDebouncedValue(codeSearch.trim().toUpperCase(), 300);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  const {
    data,
    error,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetchingNextPage,
    isLoading,
    refetch,
  } = useInfiniteQuery({
    queryKey: ["admin-products", debouncedCode, pageSize],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      adminListProducts(pageParam, pageSize, debouncedCode || undefined, signal),
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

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
    enabled: isAuthenticated && Boolean(hasNextPage) && !isFetchingNextPage,
    onIntersect: () => {
      void fetchNextPage();
    },
    rootMargin: "400px",
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ProductInput }) =>
      id ? updateProduct(id, input) : createProduct(input),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);
      setFormModalOpen(false);
      setEditingProduct(null);
      showToast(
        variables.id ? "Product updated." : "Product added to Wish.",
        "success",
      );
    },
  });

  const importMutation = useMutation({
    mutationFn: (items: ProductInput[]) => importProducts(items),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);
      setImportModalOpen(false);
      showToast(
        `Imported ${result.count} ${result.count === 1 ? "product" : "products"}.`,
        "success",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteProduct(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);
      setDeletingProduct(null);
      showToast("Product deleted.", "success");
    },
    onError: (err) => {
      showToast(
        err instanceof Error ? err.message : "Failed to delete product.",
        "error",
      );
    },
  });

  const openCreateModal = () => {
    setEditingProduct(null);
    setFormModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormModalOpen(true);
  };

  const handleSaveSubmit = async (input: ProductInput, editingId?: string) => {
    await saveMutation.mutateAsync({ id: editingId, input });
  };

  const handleDeleteConfirm = async (product: Product) => {
    await deleteMutation.mutateAsync(product.id);
  };

  const handleImportSubmit = async (items: ProductInput[]) => {
    await importMutation.mutateAsync(items);
  };

  const handleLogout = async () => {
    await logout();
    queryClient.removeQueries({ queryKey: ["admin-products"] });
    showToast("Signed out.");
  };

  if (!isAuthenticated) {
    return (
      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center">
          <Link
            to="/"
            aria-label="Wish"
            className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
          >
            <BrandMark />
          </Link>
        </div>
        <AdminAuthPanel />
      </main>
    );
  }

  return (
    <main id="main-content" className="mx-auto min-h-[calc(100vh-5rem)] max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="space-y-6"
      >
        <div className="flex flex-col gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link
              to="/"
              aria-label="Wish"
              className="mb-3 inline-flex rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
            >
              <BrandMark />
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
              Catalog Management
            </h1>
            <p className="mt-1 text-sm text-neutral-600 tabular-nums">
              {isLoading
                ? "Loading catalog…"
                : `${totalCount} ${totalCount === 1 ? "product" : "products"} registered`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 border border-neutral-950 bg-neutral-950 px-4 py-2 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Product
            </button>
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="inline-flex items-center gap-2 border border-neutral-950 bg-white px-4 py-2 text-xs font-medium tracking-wider text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-2 border border-neutral-300 bg-white px-4 py-2 text-xs font-medium tracking-wider text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <label htmlFor="admin-code-search" className="sr-only">
              Filter products by code
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              id="admin-code-search"
              name="adminCodeSearch"
              type="search"
              autoComplete="off"
              spellCheck={false}
              maxLength={32}
              value={codeSearch}
              onChange={(e) => setCodeSearch(e.target.value.toUpperCase())}
              placeholder="Filter by code (e.g. KURTI101)…"
              className="w-full border border-neutral-300 bg-white py-2 pl-9 pr-9 font-mono text-base tracking-wider text-neutral-950 placeholder:font-sans placeholder:text-sm placeholder:tracking-normal placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-xs sm:placeholder:text-xs"
            />
            {codeSearch && (
              <button
                type="button"
                onClick={() => setCodeSearch("")}
                aria-label="Clear filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="wish-skeleton h-20 w-full border border-neutral-200" />
            ))}
          </div>
        ) : isError && products.length === 0 ? (
          <div
            role="alert"
            className="flex flex-col items-center justify-center border border-neutral-200 bg-neutral-50 px-6 py-14 text-center"
          >
            <p className="text-sm font-medium text-neutral-950">
              {error instanceof Error ? error.message : "Failed to load catalog."}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-4 inline-flex items-center gap-1.5 border border-neutral-950 bg-neutral-950 px-4 py-2 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
            <h2 className="text-base font-semibold text-neutral-950">
              {debouncedCode ? `No matches for “${debouncedCode}”` : "No products yet"}
            </h2>
            <p className="mt-1 text-sm text-neutral-600">
              {debouncedCode
                ? "Try another code or clear your filter."
                : "Add your first Myntra product to publish it to Wish."}
            </p>
            {!debouncedCode && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-5 inline-flex items-center gap-2 border border-neutral-950 bg-neutral-950 px-4 py-2 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Product
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto border border-neutral-200 md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-neutral-200 bg-neutral-50 font-mono text-[11px] tracking-wider text-neutral-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Code</th>
                    <th className="px-4 py-3 font-medium">Added</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 bg-white">
                  {products.map((product) => (
                    <tr
                      key={product.id}
                      className="transition-colors hover:bg-neutral-50/70"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3.5">
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            width={44}
                            height={56}
                            loading="lazy"
                            className="h-14 w-11 shrink-0 border border-neutral-200 bg-neutral-100 object-cover"
                          />
                          <div className="min-w-0">
                            <p className="max-w-md truncate font-medium text-neutral-950">
                              {product.name}
                            </p>
                            <a
                              href={product.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-0.5 inline-flex items-center gap-1 text-xs text-neutral-500 transition-colors hover:text-neutral-950"
                            >
                              <span className="max-w-xs truncate">{product.url}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                            </a>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          translate="no"
                          className="inline-block border border-neutral-300 bg-neutral-50 px-2 py-0.5 font-mono text-xs font-medium text-neutral-900"
                        >
                          {product.code}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-500 tabular-nums">
                        {DATE_FORMATTER.format(new Date(product.createdAt))}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            aria-label={`Edit ${product.name}`}
                            className="inline-flex items-center gap-1.5 border border-neutral-300 px-2.5 py-1.5 text-xs font-medium text-neutral-800 transition-colors hover:border-neutral-950 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProduct(product)}
                            aria-label={`Delete ${product.name}`}
                            className="inline-flex items-center gap-1.5 border border-neutral-300 px-2.5 py-1.5 text-xs font-medium text-neutral-800 transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="flex gap-3 border border-neutral-200 bg-white p-3"
                >
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    width={64}
                    height={84}
                    loading="lazy"
                    className="h-21 w-16 shrink-0 border border-neutral-200 bg-neutral-100 object-cover"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <span
                        translate="no"
                        className="inline-block border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-neutral-900"
                      >
                        {product.code}
                      </span>
                      <h2 className="mt-1 line-clamp-2 text-sm font-medium text-neutral-950">
                        {product.name}
                      </h2>
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(product)}
                        className="inline-flex flex-1 items-center justify-center gap-1 border border-neutral-300 py-1.5 text-xs font-medium text-neutral-900 hover:border-neutral-950"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingProduct(product)}
                        className="inline-flex flex-1 items-center justify-center gap-1 border border-neutral-950 bg-neutral-950 py-1.5 text-xs font-medium text-white hover:bg-white hover:text-neutral-950"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div ref={sentinelRef} className="pt-4">
              {isFetchingNextPage && (
                <p
                  aria-live="polite"
                  className="text-center font-mono text-xs tracking-widest text-neutral-500 uppercase"
                >
                  Loading more…
                </p>
              )}
            </div>
          </>
        )}
      </motion.div>

      <ProductFormModal
        open={formModalOpen}
        editingProduct={editingProduct}
        isSaving={saveMutation.isPending}
        onClose={() => {
          if (!saveMutation.isPending) {
            setFormModalOpen(false);
            setEditingProduct(null);
          }
        }}
        onSubmit={handleSaveSubmit}
      />

      <BulkImportModal
        open={importModalOpen}
        isImporting={importMutation.isPending}
        onClose={() => {
          if (!importMutation.isPending) {
            setImportModalOpen(false);
          }
        }}
        onImport={handleImportSubmit}
      />

      <DeleteConfirmModal
        product={deletingProduct}
        isDeleting={deleteMutation.isPending}
        onCancel={() => {
          if (!deleteMutation.isPending) {
            setDeletingProduct(null);
          }
        }}
        onConfirm={handleDeleteConfirm}
      />
    </main>
  );
}
