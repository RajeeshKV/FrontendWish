import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import type { Product } from "../../types/wishlist";

interface DeleteConfirmModalProps {
  product: Product | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: (product: Product) => Promise<void>;
}

export function DeleteConfirmModal({
  product,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  useEffect(() => {
    if (!product) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [product, isDeleting, onCancel]);

  return (
    <AnimatePresence>
      {product && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => !isDeleting && onCancel()}
            className="fixed inset-0 bg-neutral-950/50 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-sm overscroll-contain border border-neutral-950 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-neutral-950 bg-neutral-950 text-white">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="delete-modal-title"
                  className="text-base font-semibold text-neutral-950"
                >
                  Delete product?
                </h2>
                <p className="mt-1 text-sm text-neutral-600">
                  This permanently removes{" "}
                  <strong className="font-medium text-neutral-950">
                    {product.name}
                  </strong>{" "}
                  (<span translate="no" className="font-mono text-xs">{product.code}</span>) from
                  Wish.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onCancel}
                disabled={isDeleting}
                className="border border-neutral-300 px-4 py-2 text-xs font-medium tracking-wider text-neutral-700 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void onConfirm(product)}
                disabled={isDeleting}
                className="border border-neutral-950 bg-neutral-950 px-4 py-2 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
              >
                {isDeleting ? "Deleting…" : "Delete Product"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
