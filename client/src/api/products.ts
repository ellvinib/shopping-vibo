import axios from 'axios';

const API = axios.create({ baseURL: '/api' });

export interface Product {
  id: string;
  name: string;
  category?: string;
  quality_tier?: string;
  brand?: string;
}

export interface ProductDetail extends Product {
  prices: ProductPrice[];
}

export interface ProductPrice {
  store_chain: string;
  store_name: string;
  price: number;
  unit_price?: number;
  unit?: string;
  promo_price?: number;
  last_scraped?: string;
}

export const searchProducts = (query: string) =>
  API.get<Product[]>(`/products/search?q=${encodeURIComponent(query)}`).then(r => r.data);

export const getProduct = (id: string) =>
  API.get<ProductDetail>(`/products/${id}`).then(r => r.data);

export const getPriceHistory = (id: string) =>
  API.get(`/products/${id}/price-history`).then(r => r.data);
