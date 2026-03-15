import { Page } from 'playwright';
import { BaseScraper, ScrapedProduct, ScrapedStore } from './baseScraper';

export class CarrefourScraper extends BaseScraper {
  readonly chain = 'carrefour';
  readonly baseUrl = 'https://www.carrefour.be';
  readonly rateLimit = 2000;

  async scrapeCategories(page: Page): Promise<string[]> {
    await this.navigateWithRetry(page, `${this.baseUrl}/nl/producten`);
    await this.delay(this.rateLimit);

    const categoryUrls = await page.$$eval(
      'a[href*="/nl/producten/"], .category-card a, .ds-category-card a',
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
        .$eval('h1, .category-title, [data-testid="page-title"]', (el) => el.textContent?.trim() || '')
        .catch(() => 'Onbekend');

      const pageProducts = await page.$$eval(
        '.product-card, .ds-product-card, [data-testid="product-card"]',
        (cards, baseUrl) =>
          cards.map((card) => {
            const nameEl = card.querySelector(
              '.product-card__name, .ds-product-card__name, [data-testid="product-name"], h3'
            );
            const priceWholeEl = card.querySelector(
              '.product-card__price-whole, .price-whole, [data-testid="price-whole"]'
            );
            const priceDecimalEl = card.querySelector(
              '.product-card__price-decimal, .price-decimal, [data-testid="price-decimal"]'
            );
            const unitPriceEl = card.querySelector(
              '.product-card__unit-price, .unit-price, [data-testid="unit-price"]'
            );
            const promoEl = card.querySelector(
              '.product-card__promo-price, .promo-price, [data-testid="promo-price"]'
            );
            const promoDescEl = card.querySelector(
              '.product-card__promo-label, .promo-label, [data-testid="promo-label"]'
            );
            const imageEl = card.querySelector('img');
            const linkEl = card.querySelector('a');
            const brandEl = card.querySelector(
              '.product-card__brand, [data-testid="product-brand"]'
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
        'a[rel="next"], [data-testid="pagination-next"], .pagination-next'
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
      '.store-card, [data-testid="store-card"], .store-list-item',
      (cards) =>
        cards.map((card) => {
          const nameEl = card.querySelector('.store-name, h3, [data-testid="store-name"]');
          const addressEl = card.querySelector('.store-address, [data-testid="store-address"]');
          const postcodeEl = card.querySelector('.store-postcode, [data-testid="store-postcode"]');
          const cityEl = card.querySelector('.store-city, [data-testid="store-city"]');
          const locationText = `${postcodeEl?.textContent?.trim() || ''} ${cityEl?.textContent?.trim() || ''}`.trim();
          const match = locationText.match(/(\d{4})\s+(.*)/);

          return {
            name: nameEl?.textContent?.trim() || '',
            address: addressEl?.textContent?.trim() || '',
            postcode: match?.[1] || postcodeEl?.textContent?.trim() || '',
            city: match?.[2] || cityEl?.textContent?.trim() || '',
            lat: parseFloat(card.getAttribute('data-lat') || '0'),
            lng: parseFloat(card.getAttribute('data-lng') || '0'),
            opening_hours: {} as Record<string, string>,
          };
        })
    );

    return stores.filter((s) => s.name && s.address);
  }
}
