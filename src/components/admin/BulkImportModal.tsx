import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, FileJson, Upload, X } from "lucide-react";
import { ApiError } from "../../api/client";
import type { ProductInput } from "../../types/wishlist";

interface BulkImportModalProps {
  open: boolean;
  isImporting: boolean;
  onClose: () => void;
  onImport: (items: ProductInput[]) => Promise<void>;
}

const MAX_IMPORT_ITEMS = 500;
const CODE_REGEX = /^[A-Z0-9]{1,32}$/;

const SAMPLE_JSON = JSON.stringify(
  [
    {
      imageUrl: "https://assets.myntassets.com/sample-1.jpg",
      name: "Kurti Set",
      url: "https://www.myntra.com/kurtis/brand/kurti-set/12345/buy",
      code: "KURTI101",
    },
    {
      imageUrl: "https://assets.myntassets.com/sample-2.jpg",
      name: "Cotton Saree",
      url: "https://www.myntra.com/sarees/brand/cotton-saree/67890/buy",
      code: "SAREE202",
    },
  ],
  null,
  2,
);

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

interface ParsedImportResult {
  items: ProductInput[];
  issues: string[];
}

function parseImportJson(rawText: string): ParsedImportResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { items: [], issues: [] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      items: [],
      issues: ["Invalid JSON syntax. Paste a JSON array of product objects."],
    };
  }

  if (!Array.isArray(parsed)) {
    return {
      items: [],
      issues: ["Root JSON value must be an array ([ ... ])."],
    };
  }

  if (parsed.length === 0) {
    return {
      items: [],
      issues: ["JSON array is empty. Include at least 1 product."],
    };
  }

  if (parsed.length > MAX_IMPORT_ITEMS) {
    return {
      items: [],
      issues: [
        `Too many items (${parsed.length}). Maximum allowed per import is ${MAX_IMPORT_ITEMS}.`,
      ],
    };
  }

  const normalized: ProductInput[] = [];
  const issues: string[] = [];

  parsed.forEach((entry, index) => {
    const rowLabel = `Item #${index + 1} (index ${index})`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      issues.push(`${rowLabel}: Expected an object.`);
      return;
    }

    const obj = entry as Record<string, unknown>;
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    const code = typeof obj.code === "string" ? obj.code.trim().toUpperCase() : "";
    const imageUrl = typeof obj.imageUrl === "string" ? obj.imageUrl.trim() : "";
    const url = typeof obj.url === "string" ? obj.url.trim() : "";

    const rowProblems: string[] = [];
    if (!name) rowProblems.push("name is required");
    if (!code || !CODE_REGEX.test(code)) {
      rowProblems.push("code must be 1–32 alphanumeric characters");
    }
    if (!imageUrl || !isValidHttpUrl(imageUrl)) {
      rowProblems.push("imageUrl must be http:// or https://");
    }
    if (!url || !isValidHttpUrl(url)) {
      rowProblems.push("url must be http:// or https://");
    }

    if (rowProblems.length > 0) {
      issues.push(`${rowLabel}: ${rowProblems.join("; ")}.`);
    } else {
      normalized.push({ name, code, imageUrl, url });
    }
  });

  return { items: issues.length === 0 ? normalized : [], issues };
}

function formatServerImportErrors(rawErrors: Record<string, string[]>): string[] {
  const formatted: string[] = [];
  for (const [key, messages] of Object.entries(rawErrors)) {
    const match = /^\[?(\d+)\]?(?:\.(.+))?$/.exec(key.trim());
    const prefix = match
      ? `Item #${Number(match[1]) + 1} (index ${match[1]})${match[2] ? ` · ${match[2]}` : ""}`
      : key;
    for (const msg of messages) {
      formatted.push(`${prefix}: ${msg}`);
    }
  }
  return formatted;
}

function BulkImportContent({
  isImporting,
  onClose,
  onImport,
}: Omit<BulkImportModalProps, "open">) {
  const [jsonText, setJsonText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isImporting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isImporting, onClose]);

  const parsed = useMemo(() => parseImportJson(jsonText), [jsonText]);

  const loadFile = async (file: File) => {
    setServerErrors([]);
    setGeneralError(null);
    setFileName(file.name);
    const content = await file.text();
    setJsonText(content);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void loadFile(file);
    }
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void loadFile(file);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setServerErrors([]);
    setGeneralError(null);

    if (parsed.items.length === 0) {
      if (!jsonText.trim()) {
        setGeneralError("Paste a JSON array or upload a .json file first.");
      }
      return;
    }

    try {
      await onImport(parsed.items);
    } catch (err) {
      if (err instanceof ApiError) {
        const rawErrors = err.getRawErrors();
        const formatted = formatServerImportErrors(rawErrors);
        if (formatted.length > 0) {
          setServerErrors(formatted);
          return;
        }
        setGeneralError(err.message);
      } else {
        setGeneralError(
          err instanceof Error ? err.message : "Bulk import failed.",
        );
      }
    }
  };

  const canSubmit =
    !isImporting && parsed.issues.length === 0 && parsed.items.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, y: 8 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto overscroll-contain border border-neutral-950 bg-white p-6 shadow-2xl"
    >
      <div className="mb-5 flex items-start justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <p className="font-mono text-[10px] tracking-widest text-neutral-500 uppercase">
            Bulk Import
          </p>
          <h2
            id="bulk-import-modal-title"
            className="mt-0.5 text-lg font-semibold tracking-tight text-neutral-950"
          >
            Import Products from JSON
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isImporting}
          aria-label="Close modal"
          className="rounded p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-2 border border-dashed px-4 py-5 text-center transition-colors ${
            isDragging
              ? "border-neutral-950 bg-neutral-100"
              : "border-neutral-300 bg-neutral-50/70"
          }`}
        >
          <FileJson className="h-5 w-5 text-neutral-600" aria-hidden="true" />
          <div className="text-xs text-neutral-700">
            {fileName ? (
              <span>
                Loaded <strong className="font-mono text-neutral-950">{fileName}</strong>
              </span>
            ) : (
              <span>Drop a `.json` file here or upload from your device</span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <input
              ref={fileInputRef}
              id="bulk-json-file"
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 border border-neutral-950 bg-white px-3 py-1.5 text-[11px] font-medium tracking-wider text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
            >
              <Upload className="h-3 w-3" aria-hidden="true" />
              Choose JSON File
            </button>
            <button
              type="button"
              onClick={() => {
                setFileName(null);
                setServerErrors([]);
                setGeneralError(null);
                setJsonText(SAMPLE_JSON);
              }}
              className="border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-medium tracking-wider text-neutral-700 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
            >
              Load Sample
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="bulk-json-textarea"
              className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
            >
              JSON Payload (max 500 items)
            </label>
            {jsonText.trim() && (
              <button
                type="button"
                onClick={() => {
                  setJsonText("");
                  setFileName(null);
                  setServerErrors([]);
                  setGeneralError(null);
                }}
                className="text-xs text-neutral-500 underline underline-offset-4 hover:text-neutral-950"
              >
                Clear
              </button>
            )}
          </div>
          <textarea
            id="bulk-json-textarea"
            name="bulkJson"
            rows={8}
            spellCheck={false}
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              setServerErrors([]);
              setGeneralError(null);
            }}
            placeholder='[{"imageUrl":"https://…","name":"Kurti Set","url":"https://www.myntra.com/…","code":"KURTI101"}]…'
            className="w-full border border-neutral-300 bg-white p-3 font-mono text-base leading-relaxed text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-xs sm:placeholder:text-xs"
          />
        </div>

        {generalError && (
          <p
            role="alert"
            className="border border-neutral-950 bg-neutral-950 px-3 py-2 text-xs text-white"
          >
            {generalError}
          </p>
        )}

        {parsed.issues.length > 0 && (
          <div
            role="alert"
            className="max-h-36 overflow-y-auto border border-neutral-950 bg-neutral-50 p-3 text-xs text-neutral-950"
          >
            <p className="font-semibold">
              Fix {parsed.issues.length} validation{" "}
              {parsed.issues.length === 1 ? "issue" : "issues"} before importing:
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 font-mono text-[11px]">
              {parsed.issues.slice(0, 10).map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
              {parsed.issues.length > 10 && (
                <li>…and {parsed.issues.length - 10} more</li>
              )}
            </ul>
          </div>
        )}

        {serverErrors.length > 0 && (
          <div
            role="alert"
            className="max-h-40 overflow-y-auto border border-neutral-950 bg-neutral-950 p-3 text-xs text-white"
          >
            <p className="font-semibold">Server rejected the import:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 font-mono text-[11px]">
              {serverErrors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {parsed.items.length > 0 && (
          <div className="border border-neutral-200 bg-neutral-50 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-950">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                {parsed.items.length}{" "}
                {parsed.items.length === 1 ? "product" : "products"} validated and
                ready to import
              </span>
            </div>

            <div className="mt-2.5 overflow-x-auto border border-neutral-200 bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-neutral-200 bg-neutral-50 font-mono text-[10px] tracking-wider text-neutral-500 uppercase">
                  <tr>
                    <th className="px-2.5 py-1.5 font-medium">Code</th>
                    <th className="px-2.5 py-1.5 font-medium">Name</th>
                    <th className="px-2.5 py-1.5 font-medium">URL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {parsed.items.slice(0, 4).map((item, idx) => (
                    <tr key={`${item.code}-${idx}`}>
                      <td className="px-2.5 py-1.5 font-mono text-[11px] font-medium">
                        {item.code}
                      </td>
                      <td className="max-w-[160px] truncate px-2.5 py-1.5">
                        {item.name}
                      </td>
                      <td className="max-w-[200px] truncate px-2.5 py-1.5 text-neutral-500">
                        {item.url}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsed.items.length > 4 && (
                <p className="border-t border-neutral-200 bg-neutral-50 px-2.5 py-1 font-mono text-[10px] text-neutral-500">
                  +{parsed.items.length - 4} more items
                </p>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-neutral-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="border border-neutral-300 px-4 py-2 text-xs font-medium tracking-wider text-neutral-700 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="border border-neutral-950 bg-neutral-950 px-5 py-2 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
          >
            {isImporting
              ? "Importing…"
              : parsed.items.length > 0
                ? `Import ${parsed.items.length} ${parsed.items.length === 1 ? "Product" : "Products"}`
                : "Import Products"}
          </button>
        </div>
      </form>
    </motion.div>
  );
}

export function BulkImportModal({
  open,
  isImporting,
  onClose,
  onImport,
}: BulkImportModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-import-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => !isImporting && onClose()}
            className="fixed inset-0 bg-neutral-950/50 backdrop-blur-[2px]"
          />

          <BulkImportContent
            isImporting={isImporting}
            onClose={onClose}
            onImport={onImport}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
