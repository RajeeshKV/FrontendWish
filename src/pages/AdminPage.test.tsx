import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import * as wishlistApi from "../api/wishlist";
import { ToastProvider } from "../components/ToastProvider";
import { AuthProvider } from "../context/AuthContext";
import { AdminPage } from "./AdminPage";
import type { Paged, Product } from "../types/wishlist";

function renderAdmin() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={["/admin"]}>
            <AdminPage />
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("AdminPage", () => {
  it("shows login form and surfaces 401 authentication errors", async () => {
    const user = userEvent.setup();
    vi.spyOn(wishlistApi, "login").mockRejectedValue(
      new ApiError(401, null, "Invalid credentials or session expired."),
    );

    renderAdmin();

    await user.type(screen.getByLabelText(/username/i), "admin");
    await user.type(screen.getByLabelText("Password"), "wrongpass");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(
      await screen.findByText(/Invalid username or password/i),
    ).toBeInTheDocument();
  });

  it("logs in, creates a product, and maps 400 validation errors inline", async () => {
    const user = userEvent.setup();
    const futureExpiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    vi.spyOn(wishlistApi, "login").mockResolvedValue({
      token: "test-jwt",
      expiresAt: futureExpiry,
    });

    const initialPage: Paged<Product> = {
      items: [],
      page: 1,
      size: 20,
      total: 0,
      totalPages: 1,
    };

    const updatedPage: Paged<Product> = {
      items: [
        {
          id: "p1",
          imageUrl: "https://assets.myntassets.com/kurti.jpg",
          name: "Black Cotton Kurti",
          url: "https://www.myntra.com/kurtis/123/buy",
          code: "KURTI101",
          createdAt: "2026-12-01T10:00:00Z",
          updatedAt: null,
        },
      ],
      page: 1,
      size: 20,
      total: 1,
      totalPages: 1,
    };

    vi.spyOn(wishlistApi, "adminListProducts")
      .mockResolvedValueOnce(initialPage)
      .mockResolvedValueOnce(updatedPage);

    const createSpy = vi
      .spyOn(wishlistApi, "createProduct")
      .mockRejectedValueOnce(
        new ApiError(400, {
          title: "One or more validation errors occurred.",
          status: 400,
          errors: {
            Code: ["A product with this code already exists."],
          },
        }),
      )
      .mockResolvedValueOnce(updatedPage.items[0]!);

    renderAdmin();

    await user.type(screen.getByLabelText(/username/i), "admin");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText(/Catalog Management/i)).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: /add product/i })[0]!);

    await user.type(screen.getByLabelText(/product name/i), "Black Cotton Kurti");
    await user.type(screen.getByLabelText(/product code/i), "kurti101");
    await user.type(
      screen.getByLabelText(/image url/i),
      "https://assets.myntassets.com/kurti.jpg",
    );
    await user.type(
      screen.getByLabelText(/myntra product url/i),
      "https://www.myntra.com/kurtis/123/buy",
    );

    await user.click(screen.getByRole("button", { name: /create product/i }));

    expect(
      await screen.findByText("A product with this code already exists."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /create product/i }));

    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(2));
    expect(await screen.findAllByText("Black Cotton Kurti")).not.toHaveLength(0);
  });

  it("supports forgot-password to reset-password flow", async () => {
    const user = userEvent.setup();
    vi.spyOn(wishlistApi, "forgotPassword").mockResolvedValue(undefined);
    vi.spyOn(wishlistApi, "resetPassword").mockResolvedValue(undefined);

    renderAdmin();

    await user.click(screen.getByRole("button", { name: /forgot password/i }));
    const sendCodeButton = await screen.findByRole("button", {
      name: /send reset code/i,
    });
    await user.type(screen.getByLabelText(/username/i), "admin");
    await user.click(sendCodeButton);

    expect(
      await screen.findByText(/6-digit verification code has been sent/i),
    ).toBeInTheDocument();

    const otpInput = await screen.findByLabelText(/6-digit code/i);
    await user.type(otpInput, "123456");
    await user.type(screen.getByLabelText(/new password/i), "new-secret");
    await user.click(screen.getByRole("button", { name: /reset password/i }));

    expect(
      await screen.findByText(/Password updated\. Sign in with your new password\./i),
    ).toBeInTheDocument();
  });
});
