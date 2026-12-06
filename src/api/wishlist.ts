import { api } from "./client";
import type {
  BootstrapRequest,
  BootstrapResponse,
  BulkImportResponse,
  LoginResponse,
  Paged,
  Product,
  ProductInput,
  RefreshResponse,
} from "../types/wishlist";

function buildProductsQuery(page: number, size: number, code?: string): string {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  const trimmedCode = code?.trim();
  if (trimmedCode) {
    params.set("code", trimmedCode);
  }
  return params.toString();
}

export function listProducts(
  page = 1,
  size = 20,
  code?: string,
  signal?: AbortSignal,
): Promise<Paged<Product>> {
  const query = buildProductsQuery(page, size, code);
  return api<Paged<Product>>(`/api/products/?${query}`, { signal });
}

export function adminListProducts(
  page = 1,
  size = 20,
  code?: string,
  signal?: AbortSignal,
): Promise<Paged<Product>> {
  const query = buildProductsQuery(page, size, code);
  return api<Paged<Product>>(`/api/admin/products/?${query}`, { signal });
}

export function bootstrap(input: BootstrapRequest): Promise<BootstrapResponse> {
  return api<BootstrapResponse>("/api/admin/bootstrap", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function login(username: string, password: string): Promise<LoginResponse> {
  return api<LoginResponse>("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function refresh(refreshToken: string): Promise<RefreshResponse> {
  return api<RefreshResponse>("/api/admin/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export function logout(refreshToken: string): Promise<void> {
  return api<void>("/api/admin/logout", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export function forgotPassword(username: string): Promise<void> {
  return api<void>("/api/admin/forgot-password", {
    method: "POST",
    body: JSON.stringify({ username }),
  });
}

export function resetPassword(
  username: string,
  code: string,
  newPassword: string,
): Promise<void> {
  return api<void>("/api/admin/reset-password", {
    method: "POST",
    body: JSON.stringify({ username, code, newPassword }),
  });
}

export function createProduct(input: ProductInput): Promise<Product> {
  return api<Product>("/api/admin/products/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function importProducts(inputs: ProductInput[]): Promise<BulkImportResponse> {
  return api<BulkImportResponse>("/api/admin/products/import", {
    method: "POST",
    body: JSON.stringify(inputs),
  });
}

export function updateProduct(id: string, input: ProductInput): Promise<Product> {
  return api<Product>(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteProduct(id: string): Promise<void> {
  return api<void>(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
