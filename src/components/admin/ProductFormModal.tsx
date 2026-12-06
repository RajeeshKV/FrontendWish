import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ImageOff, X } from "lucide-react";
import { ApiError } from "../../api/client";
import type { Product, ProductInput } from "../../types/wishlist";

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (input: ProductInput, editingId?: string) => Promise<void>;
}

const CODE_REGEX = /^[A-Z0-9]{1,32}$/;

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

interface ModalFormContentProps {
  editingProduct: Product | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (input: ProductInput, editingId?: string) => Promise<void>;
}

function ModalFormContent({
  editingProduct,
  isSaving,
  onClose,
  onSubmit,
}: ModalFormContentProps) {
  const [name, setName] = useState(editingProduct?.name ?? "");
  const [code, setCode] = useState((editingProduct?.code ?? "").toUpperCase());
  const [imageUrl, setImageUrl] = useState(editingProduct?.imageUrl ?? "");
  const [url, setUrl] = useState(editingProduct?.url ?? "");
  const [previewError, setPreviewError] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const nameRef = useRef<HTMLInputElement | null>(null);
  const codeRef = useRef<HTMLInputElement | null>(null);
  const imageUrlRef = useRef<HTMLInputElement | null>(null);
  const urlRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSaving) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSaving, onClose]);

  const focusFirstInvalid = (errors: Record<string, string>) => {
    if (errors.name) nameRef.current?.focus();
    else if (errors.code) codeRef.current?.focus();
    else if (errors.imageurl) imageUrlRef.current?.focus();
    else if (errors.url) urlRef.current?.focus();
  };

  const handleFormSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setGeneralError(null);

    const trimmedName = name.trim();
    const normalizedCode = code.trim().toUpperCase();
    const trimmedImageUrl = imageUrl.trim();
    const trimmedUrl = url.trim();

    const localErrors: Record<string, string> = {};
    if (!trimmedName) {
      localErrors.name = "Product name is required.";
    }
    if (!normalizedCode) {
      localErrors.code = "Product code is required.";
    } else if (!CODE_REGEX.test(normalizedCode)) {
      localErrors.code = "Use 1–32 uppercase letters or numbers only.";
    }
    if (!trimmedImageUrl || !isValidHttpUrl(trimmedImageUrl)) {
      localErrors.imageurl = "Enter a valid image URL starting with http:// or https://.";
    }
    if (!trimmedUrl || !isValidHttpUrl(trimmedUrl)) {
      localErrors.url = "Enter a valid product URL starting with http:// or https://.";
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      focusFirstInvalid(localErrors);
      return;
    }

    setFieldErrors({});

    try {
      await onSubmit(
        {
          name: trimmedName,
          code: normalizedCode,
          imageUrl: trimmedImageUrl,
          url: trimmedUrl,
        },
        editingProduct?.id,
      );
    } catch (err) {
      if (err instanceof ApiError) {
        const serverErrors = err.getFieldErrors();
        const mapped: Record<string, string> = {};
        for (const [key, messages] of Object.entries(serverErrors)) {
          if (messages[0]) {
            mapped[key] = messages[0];
          }
        }
        if (Object.keys(mapped).length > 0) {
          setFieldErrors(mapped);
          focusFirstInvalid(mapped);
          return;
        }
        setGeneralError(err.message);
      } else {
        setGeneralError(
          err instanceof Error ? err.message : "Failed to save product.",
        );
      }
    }
  };

  const showPreviewImage =
    Boolean(imageUrl.trim()) && isValidHttpUrl(imageUrl.trim()) && !previewError;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, y: 8 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain border border-neutral-950 bg-white p-6 shadow-2xl"
    >
      <div className="mb-5 flex items-start justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <p className="font-mono text-[10px] tracking-widest text-neutral-500 uppercase">
            {editingProduct ? "Update Item" : "New Item"}
          </p>
          <h2
            id="product-modal-title"
            className="mt-0.5 text-lg font-semibold tracking-tight text-neutral-950"
          >
            {editingProduct ? "Edit Product" : "Add Product"}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isSaving}
          aria-label="Close modal"
          className="rounded p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {generalError && (
        <p
          role="alert"
          className="mb-4 border border-neutral-950 bg-neutral-950 px-3 py-2 text-xs text-white"
        >
          {generalError}
        </p>
      )}

      <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="product-name"
            className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
          >
            Product Name
          </label>
          <input
            ref={nameRef}
            id="product-name"
            name="name"
            type="text"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Monochrome Linen Kurti Set…"
            className="w-full border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
          />
          {fieldErrors.name && (
            <p className="text-xs font-medium text-neutral-950">{fieldErrors.name}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="product-code"
            className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
          >
            Product Code
          </label>
          <input
            ref={codeRef}
            id="product-code"
            name="code"
            type="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={32}
            value={code}
            onChange={(e) =>
              setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
            }
            placeholder="KURTI101…"
            className="w-full border border-neutral-300 bg-white px-3 py-2 font-mono text-base tracking-wider text-neutral-950 placeholder:font-sans placeholder:text-sm placeholder:tracking-normal placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
          />
          <p className="text-[11px] text-neutral-500">
            Alphanumeric only, up to 32 characters. Automatically uppercased.
          </p>
          {fieldErrors.code && (
            <p className="text-xs font-medium text-neutral-950">{fieldErrors.code}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="product-image-url"
            className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
          >
            Image URL
          </label>
          <div className="flex gap-3">
            <input
              ref={imageUrlRef}
              id="product-image-url"
              name="imageUrl"
              type="url"
              autoComplete="off"
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setPreviewError(false);
              }}
              placeholder="https://assets.myntassets.com/…"
              className="min-w-0 flex-1 border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
            />
            <div className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden border border-neutral-200 bg-neutral-100">
              {showPreviewImage ? (
                <img
                  src={imageUrl.trim()}
                  alt="Preview"
                  width={40}
                  height={48}
                  onError={() => setPreviewError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageOff className="h-4 w-4 text-neutral-400" aria-hidden="true" />
              )}
            </div>
          </div>
          {fieldErrors.imageurl && (
            <p className="text-xs font-medium text-neutral-950">
              {fieldErrors.imageurl}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="product-url"
            className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
          >
            Myntra Product URL
          </label>
          <input
            ref={urlRef}
            id="product-url"
            name="url"
            type="url"
            autoComplete="off"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.myntra.com/…"
            className="w-full border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
          />
          {fieldErrors.url && (
            <p className="text-xs font-medium text-neutral-950">{fieldErrors.url}</p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-neutral-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="border border-neutral-300 px-4 py-2 text-xs font-medium tracking-wider text-neutral-700 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="border border-neutral-950 bg-neutral-950 px-5 py-2 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
          >
            {isSaving
              ? "Saving…"
              : editingProduct
                ? "Save Changes"
                : "Create Product"}
          </button>
        </div>
      </form>
    </motion.div>
  );
}

export function ProductFormModal({
  open,
  editingProduct,
  isSaving,
  onClose,
  onSubmit,
}: ProductFormModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => !isSaving && onClose()}
            className="fixed inset-0 bg-neutral-950/50 backdrop-blur-[2px]"
          />

          <ModalFormContent
            key={editingProduct?.id ?? "new"}
            editingProduct={editingProduct}
            isSaving={isSaving}
            onClose={onClose}
            onSubmit={onSubmit}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
