export interface Product {
  id: string;
  imageUrl: string;
  name: string;
  url: string;
  code: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface Paged<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
  totalPages: number;
}

export interface ProductInput {
  imageUrl: string;
  name: string;
  url: string;
  code: string;
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  refreshToken: string;
  refreshExpiresAt: string;
}

export interface RefreshResponse {
  token: string;
  expiresAt: string;
  refreshToken: string;
  refreshExpiresAt: string;
}

export interface BootstrapRequest {
  username: string;
  email: string;
  password: string;
}

export interface BootstrapResponse {
  id: string;
}

export interface BulkImportResponse {
  count: number;
  items: Product[];
}

export interface ValidationProblem {
  type?: string;
  title?: string;
  status?: number;
  errors: Record<string, string[]>;
}
