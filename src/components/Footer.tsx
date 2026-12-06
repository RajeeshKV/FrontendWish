export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-6 sm:px-6 lg:px-8">
        <p className="font-mono text-xs text-neutral-500 tabular-nums">
          © {year} All rights reserved.
        </p>
      </div>
    </footer>
  );
}
