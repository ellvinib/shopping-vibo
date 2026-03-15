import { Page } from 'playwright';
import { BaseScraper, ScrapedProduct, ScrapedStore } from './baseScraper';

export class AldiScraper extends BaseScraper {
  readonly chain = 'aldi';
  readonly baseUrl = 'https://www.aldi.be';
  readonly rateLimit = 2000;

  async scrapeCategories(page: Page): Promise<string[]> {
    await this.navigateWithRetry(page, `${this.baseUrl}/nl/producten`);
    await this.delay(this.rateLimit);

    const categoryUrls = await page.$$eval(
      'a[href*="/nl/producten/"], .category-overview a, .mod-article-tile a',
      (links, base) =>
        links
          .map((a) => {
            const href = a.getAttribute('href');
            if (!href || href === '/nl/producten') return null;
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
        .$eval('h1, .category-page__title, .mod-heading', (el) => el.textContent?.trim() || '')
        .catch(() => 'Onbekend');

      const pageProducts = await page.$$eval(
        '.mod-article-tile, .product-card, [data-testid="product-tile"]',
        (cards, baseUrl) =>
          cards.map((card) => {
            const nameEl = card.querySelector(
              '.mod-article-tile__title, .product-title, h3, h4'
            );
            const priceEl = card.querySelector(
              '.mod-article-tile__price, .price, .product-price'
            );
            const unitPriceEl = card.querySelector(
              '.mod-article-tile__base-price, .unit-price, .base-price'
            );
            const promoEl = card.querySelector(
              '.mod-article-tile__old-price, .promo-price, .was-price'
            );
            const promoDescEl = card.querySelector(
              '.mod-article-tile__badge, .promo-badge, .discount-label'
            );
            const imageEl = card.querySelector('img');
            const linkEl = card.querySelector('a');
            const brandEl = card.querySelector('.mod-article-tile__brand, .brand');

            const name = nameEl?.textContent?.trim() || '';
            const priceText = priceEl?.textContent?.trim().replace(/[^0-9.,]/g, '').replace(',', '.') || '0';
            const unitPriceText = unitPriceEl?.textContent?.trim().replace(/[^0-9.,]/g, '').replace(',', '.') || '';
            const promoPriceText = promoEl?.textContent?.trim().replace(/[^0-9.,]/g, '').replace(',', '.') || '';
            const href = linkEl?.getAttribute('href') || '';
            const productUrl = href.startsWith('http') ? href : `${baseUrl}${href}`;

            return {
              store_product_name: name,
              brand: brandEl?.textContent?.trim() || null,
              price: parseFloat(priceText) || 0,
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
        'a[rel="next"], .pagination__next, [data-testid="pagination-next"]'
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
    await this.navigateWithRetry(page, `${this.baseUrl}/nl/informatie/winkelzoeker`);
    await this.delay(this.rateLimit);

    const stores = await page.$$eval(
      '.store-card, .store-item, [data-testid="store-item"]',
      (cards) =>
        cards.map((card) => {
          const nameEl = card.querySelector('.store-name, h3, [data-testid="store-name"]');
          const addressEl = card.querySelector('.store-address, .address');
          const locationText = card.querySelector('.store-location, .city')?.textContent?.trim() || '';
          const match = locationText.match(/(\d{4})\s+(.*)/);

          return {
            name: nameEl?.textContent?.trim() || '',
            address: addressEl?.textContent?.trim() || '',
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
