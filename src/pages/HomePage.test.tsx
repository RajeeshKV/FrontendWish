import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import * as wishlistApi from "../api/wishlist";
import { HomePage } from "./HomePage";
import type { Paged, Product } from "../types/wishlist";

function makeProduct(index: number): Product {
  return {
    id: `prod-${index}`,
    imageUrl: `https://assets.myntassets.com/item-${index}.jpg`,
    name: `Monochrome Kurti ${index}`,
    url: `https://www.myntra.com/kurtis/item-${index}/buy`,
    code: `KURTI${index}`,
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: null,
  };
}

function renderHome(initialEntry = "/") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("HomePage", () => {
  it("renders product cards with View Product links and no Prev/Next buttons", async () => {
    const page1: Paged<Product> = {
      items: [makeProduct(101), makeProduct(102)],
      page: 1,
      size: 20,
      total: 2,
      totalPages: 1,
    };
    vi.spyOn(wishlistApi, "listProducts").mockResolvedValue(page1);

    renderHome();

    expect(await screen.findByText("Monochrome Kurti 101")).toBeInTheDocument();
    expect(screen.getByText("KURTI101")).toBeInTheDocument();

    const viewLink = screen.getByRole("link", {
      name: "View Monochrome Kurti 101 on Myntra",
    });
    expect(viewLink).toHaveAttribute(
      "href",
      "https://www.myntra.com/kurtis/item-101/buy",
    );

    expect(screen.getByRole("heading", { name: "Wish" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /admin/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /prev/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /next/i })).not.toBeInTheDocument();
  });

  it("auto-loads the next page when the bottom sentinel intersects", async () => {
    let observerCallback: IntersectionObserverCallback | null = null;
    class MockIntersectionObserver {
      constructor(cb: IntersectionObserverCallback) {
        observerCallback = cb;
      }
      observe = vi.fn();
      disconnect = vi.fn();
      unobserve = vi.fn();
      takeRecords = vi.fn(() => []);
      root = null;
      rootMargin = "";
      thresholds = [];
    }
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);

    const listSpy = vi
      .spyOn(wishlistApi, "listProducts")
      .mockResolvedValueOnce({
        items: [makeProduct(1)],
        page: 1,
        size: 20,
        total: 2,
        totalPages: 2,
      })
      .mockResolvedValueOnce({
        items: [makeProduct(2)],
        page: 2,
        size: 20,
        total: 2,
        totalPages: 2,
      });

    renderHome();

    expect(await screen.findByText("Monochrome Kurti 1")).toBeInTheDocument();
    expect(observerCallback).not.toBeNull();

    act(() => {
      observerCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });

    expect(await screen.findByText("Monochrome Kurti 2")).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it("debounces code search and shows empty state with clear button", async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(wishlistApi, "listProducts")
      .mockResolvedValueOnce({
        items: [makeProduct(101)],
        page: 1,
        size: 20,
        total: 1,
        totalPages: 1,
      })
      .mockResolvedValueOnce({
        items: [],
        page: 1,
        size: 20,
        total: 0,
        totalPages: 1,
      });

    renderHome();
    await screen.findByText("Monochrome Kurti 101");

    const input = screen.getByPlaceholderText(/Search by code/i);
    await user.type(input, "missing99");

    expect(input).toHaveValue("MISSING99");

    await waitFor(
      () => {
        expect(listSpy).toHaveBeenLastCalledWith(
          1,
          20,
          "MISSING99",
          expect.any(AbortSignal),
        );
      },
      { timeout: 1000 },
    );

    expect(
      await screen.findByText(/No products match “MISSING99”/i),
    ).toBeInTheDocument();
  });
});
