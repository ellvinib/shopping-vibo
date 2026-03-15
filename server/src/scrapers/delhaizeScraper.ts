import { Page } from 'playwright';
import { BaseScraper, ScrapedProduct, ScrapedStore } from './baseScraper';

export class DelhaizeScraper extends BaseScraper {
  readonly chain = 'delhaize';
  readonly baseUrl = 'https://www.delhaize.be';
  readonly rateLimit = 2000;

  async scrapeCategories(page: Page): Promise<string[]> {
    await this.navigateWithRetry(page, `${this.baseUrl}/nl/shop`);
    await this.delay(this.rateLimit);

    const categoryUrls = await page.$$eval(
      'a[href*="/nl/shop/"], .category-card a, [data-testid="category-card"] a',
      (links, base) =>
        links
          .map((a) => {
            const href = a.getAttribute('href');
            if (!href || href === '/nl/shop') return null;
            return href.startsWith('http') ? href : `${base}${href}`;
          })
          .filter(Boolean) as string[],
      this.baseUrl
    );

    return [...new Set(categoryUrls)];
  }

  async scrapeProducts(page: Page, categoryUrl: string): Promise<ScrapedProduct[]> {
    const products: ScrapedProduct[] = [];
    let currentUrl: string | null = categoryUrl;

    while (currentUrl) {
      await this.navigateWithRetry(page, currentUrl);
      await this.delay(this.rateLimit);

      const categoryName = await page
        .$eval('h1, .category-title, [data-testid="category-title"]', (el) => el.textContent?.trim() || '')
        .catch(() => 'Onbekend');

      const pageProducts = await page.$$eval(
        '.product-card, [data-testid="product-card"], .product-tile',
        (cards, baseUrl) =>
          cards.map((card) => {
            const nameEl = card.querySelector(
              '.product-name, [data-testid="product-name"], h3'
            );
            const priceWholeEl = card.querySelector(
              '.price--whole, [data-testid="price-whole"], .price-integer'
            );
            const priceDecimalEl = card.querySelector(
              '.price--decimal, [data-testid="price-decimal"], .price-fraction'
            );
            const unitPriceEl = card.querySelector(
              '.unit-price, [data-testid="unit-price"], .base-price'
            );
            const promoEl = card.querySelector(
              '.promo-price, [data-testid="promo-price"], .red-price'
            );
            const promoDescEl = card.querySelector(
              '.promo-label, [data-testid="promo-label"], .promotion-badge'
            );
            const imageEl = card.querySelector('img');
            const linkEl = card.querySelector('a');
            const brandEl = card.querySelector(
              '.product-brand, [data-testid="brand"], .brand-name'
            );

            const name = nameEl?.textContent?.trim() || '';
            const whole = priceWholeEl?.textContent?.trim() || '0';
            const decimal = priceDecimalEl?.textContent?.trim() || '00';
            const price = parseFloat(`${whole}.${decimal}`);
            const unitPriceText = unitPriceEl?.textContent?.trim().replace(/[^0-9.,]/g, '').replace(',', '.') || '';
            const promoPriceText = promoEl?.textContent?.trim().replace(/[^0-9.,]/g, '').replace(',', '.') || '';
            const href = linkEl?.getAttribute('href') || '';
            const productUrl = href.startsWith('http') ? href : `${baseUrl}${href}`;

            return {
              store_product_name: name,
              brand: brandEl?.textContent?.trim() || null,
              price: price || 0,
              price_per_unit: unitPriceText ? parseFloat(unitPriceText) || null : null,
              promo_price: promoPriceText ? parseFloat(promoPriceText) || null : null,
              promo_description: promoDescEl?.textContent?.trim() || null,
              image_url: imageEl?.getAttribute('src') || null,
              product_url: productUrl,
              ean_barcode: null,
            };
          }),
        this.baseUrl
      );

      for (const p of pageProducts) {
        if (p.store_product_name && p.price > 0) {
          products.push({ ...p, category: categoryName });
        }
      }

      const nextButton = await page.$(
        'a[rel="next"], [data-testid="next-page"], .pagination-next'
      );
      if (nextButton) {
        const nextHref = await nextButton.getAttribute('href');
        currentUrl = nextHref
          ? nextHref.startsWith('http')
            ? nextHref
            : `${this.baseUrl}${nextHref}`
          : null;
      } else {
        currentUrl = null;
      }
    }

    return products;
  }

  async scrapeStores(page: Page): Promise<ScrapedStore[]> {
    await this.navigateWithRetry(page, `${this.baseUrl}/nl/winkels`);
    await this.delay(this.rateLimit);

    const stores = await page.$$eval(
      '.store-card, [data-testid="store-card"], .store-item',
      (cards) =>
        cards.map((card) => {
          const nameEl = card.querySelector('.store-name, h3, [data-testid="store-name"]');
          const addressEl = card.querySelector('.store-address, [data-testid="store-address"]');
          const postcodeEl = card.querySelector('[data-testid="store-postcode"]');
          const cityEl = card.querySelector('[data-testid="store-city"]');

          const name = nameEl?.textContent?.trim() || '';
          const address = addressEl?.textContent?.trim() || '';

          return {
            name,
            address,
            postcode: postcodeEl?.textContent?.trim() || '',
            city: cityEl?.textContent?.trim() || '',
            lat: parseFloat(card.getAttribute('data-lat') || '0'),
            lng: parseFloat(card.getAttribute('data-lng') || '0'),
            opening_hours: {} as Record<string, string>,
          };
        })
    );

    return stores.filter((s) => s.name && s.address);
  }
}
