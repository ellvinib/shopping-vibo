import { Page } from 'playwright';
import { BaseScraper, ScrapedProduct, ScrapedStore } from './baseScraper';

export class AhScraper extends BaseScraper {
  readonly chain = 'ah';
  readonly baseUrl = 'https://www.ah.be';
  readonly rateLimit = 1500;

  async scrapeCategories(page: Page): Promise<string[]> {
    await this.navigateWithRetry(page, `${this.baseUrl}/producten`);
    await this.delay(this.rateLimit);

    const categoryUrls = await page.$$eval(
      'a[href*="/producten/"], .taxonomy-card a, [data-testid="taxonomy-link"]',
      (links, base) =>
        links
          .map((a) => {
            const href = a.getAttribute('href');
            if (!href || href === '/producten') return null;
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
        .$eval('h1, [data-testid="page-title"]', (el) => el.textContent?.trim() || '')
        .catch(() => 'Onbekend');

      const pageProducts = await page.$$eval(
        '[data-testid="product-card"], .product-card-portrait, .product-card',
        (cards, baseUrl) =>
          cards.map((card) => {
            const nameEl = card.querySelector(
              '[data-testid="product-title"], .product-title, .line-clamp'
            );
            const priceIntEl = card.querySelector(
              '[data-testid="price-amount"], .price-amount__integer, .price-integer'
            );
            const priceDecEl = card.querySelector(
              '.price-amount__fractional, .price-decimal'
            );
            const unitPriceEl = card.querySelector(
              '[data-testid="unit-price"], .unit-price'
            );
            const promoEl = card.querySelector(
              '[data-testid="bonus-price"], .bonus-price, .promo-price'
            );
            const promoDescEl = card.querySelector(
              '[data-testid="bonus-label"], .bonus-label, .shield'
            );
            const imageEl = card.querySelector('img');
            const linkEl = card.querySelector('a[href*="/producten/"]');
            const brandEl = card.querySelector(
              '[data-testid="product-brand"], .product-brand'
            );

            const name = nameEl?.textContent?.trim() || '';
            const priceInt = priceIntEl?.textContent?.trim() || '0';
            const priceDec = priceDecEl?.textContent?.trim() || '00';
            const price = parseFloat(`${priceInt}.${priceDec}`);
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
        'a[rel="next"], [data-testid="pagination-next"], .pagination__next'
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
    await this.navigateWithRetry(page, `${this.baseUrl}/winkels`);
    await this.delay(this.rateLimit);

    const stores = await page.$$eval(
      '.store-card, [data-testid="store-card"], .store-list-item',
      (cards) =>
        cards.map((card) => {
          const nameEl = card.querySelector('.store-name, h3, [data-testid="store-name"]');
          const addressEl = card.querySelector('.store-address, [data-testid="store-address"]');
          const locationEl = card.querySelector('.store-location, [data-testid="store-location"]');

          const name = nameEl?.textContent?.trim() || '';
          const address = addressEl?.textContent?.trim() || '';
          const location = locationEl?.textContent?.trim() || '';
          const match = location.match(/(\d{4})\s+(.*)/);

          return {
            name,
            address,
            postcode: match?.[1] || '',
            city: match?.[2] || '',
            lat: parseFloat(card.getAttribute('data-lat') || '0'),
            lng: parseFloat(card.getAttribute('data-lng') || '0'),
            opening_hours: {} as Record<string, string>,
          };
        })
    );

    return stores.filter((s) => s.name && s.address);
  }
}
