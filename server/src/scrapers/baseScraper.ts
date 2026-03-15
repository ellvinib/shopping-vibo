import { Browser, Page } from 'playwright';

export interface ScrapedProduct {
  store_product_name: string;
  brand: string | null;
  price: number;
  price_per_unit: number | null;
  promo_price: number | null;
  promo_description: string | null;
  image_url: string | null;
  product_url: string;
  ean_barcode: string | null;
  category: string;
}

export interface ScrapedStore {
  name: string;
  address: string;
  postcode: string;
  city: string;
  lat: number;
  lng: number;
  opening_hours: Record<string, string>;
}

export abstract class BaseScraper {
  protected browser: Browser | null = null;
  abstract readonly chain: string;
  abstract readonly baseUrl: string;
  abstract readonly rateLimit: number;

  abstract scrapeCategories(page: Page): Promise<string[]>;
  abstract scrapeProducts(page: Page, categoryUrl: string): Promise<ScrapedProduct[]>;
  abstract scrapeStores(page: Page): Promise<ScrapedStore[]>;

  protected async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  protected async navigateWithRetry(page: Page, url: string, retries = 3): Promise<void> {
    for (let i = 0; i < retries; i++) {
      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
        return;
      } catch (error) {
        if (i === retries - 1) throw error;
        await this.delay(2000 * (i + 1));
      }
    }
  }
}
