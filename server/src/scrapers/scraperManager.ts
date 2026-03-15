import { chromium, Browser, Page } from 'playwright';
import { Knex } from 'knex';
import { BaseScraper, ScrapedProduct } from './baseScraper';
import { ColruytScraper } from './colruytScraper';
import { AhScraper } from './ahScraper';
import { DelhaizeScraper } from './delhaizeScraper';
import { AldiScraper } from './aldiScraper';
import { CarrefourScraper } from './carrefourScraper';

export class ScraperManager {
  private scrapers: BaseScraper[];
  private browser: Browser | null = null;

  constructor(private db?: Knex) {
    this.scrapers = [
      new ColruytScraper(),
      new AhScraper(),
      new DelhaizeScraper(),
      new AldiScraper(),
      new CarrefourScraper(),
    ];
  }

  async runAll(): Promise<void> {
    this.browser = await chromium.launch({
      headless: true,
    });

    try {
      for (const scraper of this.scrapers) {
        await this.runScraper(scraper);
      }
    } finally {
      await this.browser.close();
      this.browser = null;
    }
  }

  private async runScraper(scraper: BaseScraper): Promise<void> {
    const context = await this.browser!.newContext({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      locale: 'nl-BE',
    });
    const page = await context.newPage();

    try {
      console.log(`[ScraperManager] Starting scrape for ${scraper.chain}...`);
      const categories = await scraper.scrapeCategories(page);
      console.log(`[ScraperManager] Found ${categories.length} categories for ${scraper.chain}`);

      let totalProducts = 0;
      for (const categoryUrl of categories) {
        try {
          const products = await scraper.scrapeProducts(page, categoryUrl);
          console.log(
            `[ScraperManager] Scraped ${products.length} products from ${categoryUrl}`
          );
          if (this.db) {
            await this.upsertProducts(scraper.chain, products);
          }
          totalProducts += products.length;
        } catch (error) {
          console.error(
            `[ScraperManager] Error scraping category ${categoryUrl}:`,
            error
          );
        }
      }
      console.log(
        `[ScraperManager] Finished ${scraper.chain}: ${totalProducts} total products`
      );
    } catch (error) {
      console.error(`[ScraperManager] Error with ${scraper.chain}:`, error);
    } finally {
      await context.close();
    }
  }

  async upsertProducts(chain: string, products: ScrapedProduct[]): Promise<void> {
    if (!this.db) return;

    for (const product of products) {
      const existing = await this.db('store_products')
        .where({ store_chain: chain, product_url: product.product_url })
        .first();

      if (existing) {
        const priceChanged = parseFloat(existing.price) !== product.price;

        await this.db('store_products')
          .where({ id: existing.id })
          .update({
            store_product_name: product.store_product_name,
            brand: product.brand,
            price: product.price,
            price_per_unit: product.price_per_unit,
            promo_price: product.promo_price,
            promo_description: product.promo_description,
            image_url: product.image_url,
            ean_barcode: product.ean_barcode,
            in_stock: true,
            last_scraped_at: new Date(),
            updated_at: new Date(),
          });

        if (priceChanged) {
          await this.db('price_history').insert({
            store_product_id: existing.id,
            price: product.price,
            recorded_at: new Date(),
          });
        }
      } else {
        const [inserted] = await this.db('store_products')
          .insert({
            store_chain: chain,
            store_product_name: product.store_product_name,
            brand: product.brand,
            price: product.price,
            price_per_unit: product.price_per_unit,
            promo_price: product.promo_price,
            promo_description: product.promo_description,
            image_url: product.image_url,
            product_url: product.product_url,
            ean_barcode: product.ean_barcode,
            in_stock: true,
            last_scraped_at: new Date(),
          })
          .returning('id');

        await this.db('price_history').insert({
          store_product_id: inserted.id,
          price: product.price,
          recorded_at: new Date(),
        });
      }
    }
  }
}
