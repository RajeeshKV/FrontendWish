import { useState, type MouseEvent } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, ImageOff } from "lucide-react";
import { detectDevicePlatform, resolveMyntraNavigation } from "../lib/myntraLink";
import type { Product } from "../types/wishlist";

interface ProductCardProps {
  product: Product;
  index: number;
  priority?: boolean;
}

export function ProductCard({ product, index, priority = false }: ProductCardProps) {
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  const platform = detectDevicePlatform();
  const nav = resolveMyntraNavigation(product.url, platform);

  const handleNavigate = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!nav) {
      event.preventDefault();
      return;
    }

    // On Android for Myntra domains, trigger the intent:// URI so Chrome/Android
    // launches the Myntra app directly and falls back to browser_fallback_url if missing.
    if (platform === "android" && nav.actionHref !== nav.href) {
      event.preventDefault();
      window.location.assign(nav.actionHref);
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.32,
        delay: Math.min(index % 12, 11) * 0.03,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group flex flex-col border border-neutral-200 bg-white transition-colors duration-200 hover:border-neutral-950"
    >
      <a
        href={nav?.href ?? "#"}
        target={nav?.target}
        rel={nav?.rel}
        onClick={handleNavigate}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block aspect-[3/4] w-full overflow-hidden bg-neutral-100"
      >
        {!imageLoaded && !imageError && (
          <div className="wish-skeleton absolute inset-0" />
        )}

        {imageError ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-neutral-100 p-4 text-neutral-400">
            <ImageOff className="h-6 w-6" aria-hidden="true" />
            <span className="text-[11px] font-medium tracking-wider uppercase">
              Preview unavailable
            </span>
          </div>
        ) : (
          <img
            src={product.imageUrl}
            alt={product.name}
            width={600}
            height={800}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageError(true)}
            className={`h-full w-full object-cover transition-[transform,opacity] duration-500 ease-out group-hover:scale-[1.03] ${
              imageLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        )}

        <span
          translate="no"
          className="absolute left-2.5 top-2.5 border border-neutral-950/10 bg-white/90 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-neutral-900 uppercase backdrop-blur-sm"
        >
          {product.code}
        </span>
      </a>

      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:p-4">
        <h2 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-snug text-neutral-950 sm:text-[15px]">
          {product.name}
        </h2>

        <a
          href={nav?.href ?? "#"}
          target={nav?.target}
          rel={nav?.rel}
          onClick={handleNavigate}
          aria-label={`View ${product.name} on Myntra`}
          className="inline-flex w-full items-center justify-center gap-1.5 border border-neutral-950 bg-neutral-950 px-3 py-2.5 text-xs font-medium tracking-wider text-white uppercase transition-colors duration-150 hover:bg-white hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
        >
          <span>View Product</span>
          <ArrowUpRight
            className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </a>
      </div>
    </motion.article>
  );
}
