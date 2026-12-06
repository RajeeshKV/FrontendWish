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
}

export interface ValidationProblem {
  type?: string;
  title?: string;
  status?: number;
  errors: Record<string, string[]>;
}
