import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

  it("logs in, creates a product, maps 400 validation errors inline, and logs out via refresh revocation", async () => {
    const user = userEvent.setup();
    const futureExpiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const futureRefreshExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    vi.spyOn(wishlistApi, "login").mockResolvedValue({
      token: "test-jwt",
      expiresAt: futureExpiry,
      refreshToken: "test-refresh",
      refreshExpiresAt: futureRefreshExpiry,
    });
    const logoutSpy = vi.spyOn(wishlistApi, "logout").mockResolvedValue(undefined);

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

    await user.click(screen.getByRole("button", { name: /sign out/i }));
    await waitFor(() => expect(logoutSpy).toHaveBeenCalledWith("test-refresh"));
    expect(await screen.findByText(/Sign in to Wish/i)).toBeInTheDocument();
  });

  it("supports bulk JSON import and displays index-keyed server validation errors", async () => {
    const user = userEvent.setup();
    const futureExpiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const futureRefreshExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    vi.spyOn(wishlistApi, "login").mockResolvedValue({
      token: "test-jwt",
      expiresAt: futureExpiry,
      refreshToken: "test-refresh",
      refreshExpiresAt: futureRefreshExpiry,
    });

    vi.spyOn(wishlistApi, "adminListProducts").mockResolvedValue({
      items: [],
      page: 1,
      size: 20,
      total: 0,
      totalPages: 1,
    });

    const importSpy = vi
      .spyOn(wishlistApi, "importProducts")
      .mockRejectedValueOnce(
        new ApiError(400, {
          status: 400,
          errors: {
            "1": ["Duplicate product code SAREE202."],
          },
        }),
      )
      .mockResolvedValueOnce({
        count: 2,
        items: [
          {
            id: "1",
            imageUrl: "https://assets.myntassets.com/1.jpg",
            name: "Kurti Set",
            url: "https://www.myntra.com/kurtis/1/buy",
            code: "KURTI101",
            createdAt: "2026-12-01T10:00:00Z",
            updatedAt: null,
          },
          {
            id: "2",
            imageUrl: "https://assets.myntassets.com/2.jpg",
            name: "Cotton Saree",
            url: "https://www.myntra.com/sarees/2/buy",
            code: "SAREE202",
            createdAt: "2026-12-01T10:00:00Z",
            updatedAt: null,
          },
        ],
      });

    renderAdmin();

    await user.type(screen.getByLabelText(/username/i), "admin");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText(/Catalog Management/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /import json/i }));

    const textarea = await screen.findByLabelText(/JSON Payload/i);
    const payload = JSON.stringify([
      {
        imageUrl: "https://assets.myntassets.com/1.jpg",
        name: "Kurti Set",
        url: "https://www.myntra.com/kurtis/1/buy",
        code: "kurti101",
      },
      {
        imageUrl: "https://assets.myntassets.com/2.jpg",
        name: "Cotton Saree",
        url: "https://www.myntra.com/sarees/2/buy",
        code: "saree202",
      },
    ]);

    fireEvent.change(textarea, { target: { value: payload } });

    expect(
      screen.getByText(/2 products validated and ready to import/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /import 2 products/i }));

    expect(
      await screen.findByText(/Item #2 \(index 1\): Duplicate product code SAREE202\./i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /import 2 products/i }));

    await waitFor(() => expect(importSpy).toHaveBeenCalledTimes(2));
    expect(importSpy).toHaveBeenLastCalledWith([
      {
        imageUrl: "https://assets.myntassets.com/1.jpg",
        name: "Kurti Set",
        url: "https://www.myntra.com/kurtis/1/buy",
        code: "KURTI101",
      },
      {
        imageUrl: "https://assets.myntassets.com/2.jpg",
        name: "Cotton Saree",
        url: "https://www.myntra.com/sarees/2/buy",
        code: "SAREE202",
      },
    ]);
    expect(await screen.findByText(/Imported 2 products\./i)).toBeInTheDocument();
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

  it("supports one-time admin bootstrap", async () => {
    const user = userEvent.setup();
    const bootstrapSpy = vi
      .spyOn(wishlistApi, "bootstrap")
      .mockResolvedValue({ id: "admin-guid-1" });

    renderAdmin();

    await user.click(
      screen.getByRole("button", { name: /first-time setup\? create initial admin/i }),
    );

    const createAdminBtn = await screen.findByRole("button", {
      name: /create admin/i,
    });
    await user.type(screen.getByLabelText(/username/i), "admin");
    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText("Password"), "change-me-123");
    await user.click(createAdminBtn);

    await waitFor(() =>
      expect(bootstrapSpy).toHaveBeenCalledWith({
        username: "admin",
        email: "admin@example.com",
        password: "change-me-123",
      }),
    );

    expect(
      await screen.findByText(/Admin account created\. Sign in with your credentials\./i),
    ).toBeInTheDocument();
  });
});
