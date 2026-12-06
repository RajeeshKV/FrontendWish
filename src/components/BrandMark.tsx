export function BrandMark({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none" translate="no">
      <span
        className={
          inverted
            ? "flex h-7 w-7 items-center justify-center bg-white text-neutral-950"
            : "flex h-7 w-7 items-center justify-center bg-neutral-950 text-white"
        }
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M3.5 5.5h2.9l3.1 10.1L12.1 7h1.8l2.6 8.6L19.6 5.5h2.9L18 19h-2.5l-2.5-8.2L10.5 19H8L3.5 5.5Z" />
        </svg>
      </span>
      <span className="text-base font-semibold tracking-[-0.03em] uppercase">
        Wish
      </span>
    </span>
  );
}
