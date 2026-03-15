import { Page } from 'playwright';
import { BaseScraper, ScrapedProduct, ScrapedStore } from './baseScraper';

export class ColruytScraper extends BaseScraper {
  readonly chain = 'colruyt';
  readonly baseUrl = 'https://www.colruyt.be';
  readonly rateLimit = 2000;

  async scrapeCategories(page: Page): Promise<string[]> {
    await this.navigateWithRetry(page, `${this.baseUrl}/nl/producten/alle-categorieen`);
    await this.delay(this.rateLimit);

    const categoryUrls = await page.$$eval(
      'a.category-card, a[data-testid="category-link"], .category-list a',
      (links, base) =>
        links
          .map((a) => {
            const href = a.getAttribute('href');
            if (!href) return null;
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
        '.product-card, .product-tile, [data-testid="product-card"]',
        (cards, baseUrl) =>
          cards.map((card) => {
            const nameEl = card.querySelector(
              '.product-name, .product-title, [data-testid="product-name"], h3, h2'
            );
            const priceEl = card.querySelector(
              '.product-price, .price, [data-testid="product-price"], .current-price'
            );
            const unitPriceEl = card.querySelector(
              '.unit-price, .price-per-unit, [data-testid="unit-price"]'
            );
            const promoEl = card.querySelector(
              '.promo-price, .promotion-price, [data-testid="promo-price"]'
            );
            const promoDescEl = card.querySelector(
              '.promo-description, .promotion-label, [data-testid="promo-label"]'
            );
            const imageEl = card.querySelector('img');
            const linkEl = card.querySelector('a');
            const brandEl = card.querySelector(
              '.product-brand, .brand, [data-testid="product-brand"]'
            );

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

      // Check for next page
      const nextButton = await page.$(
        'a[rel="next"], .pagination-next, [data-testid="next-page"], .next-page'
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
    await this.navigateWithRetry(page, `${this.baseUrl}/nl/winkelzoeker`);
    await this.delay(this.rateLimit);

    const stores = await page.$$eval(
      '.store-card, .store-item, [data-testid="store-card"]',
      (cards) =>
        cards.map((card) => {
          const nameEl = card.querySelector('.store-name, h3, h2, [data-testid="store-name"]');
          const addressEl = card.querySelector('.store-address, .address, [data-testid="store-address"]');
          const postcodeEl = card.querySelector('.store-postcode, [data-testid="store-postcode"]');
          const cityEl = card.querySelector('.store-city, [data-testid="store-city"]');

          const name = nameEl?.textContent?.trim() || '';
          const address = addressEl?.textContent?.trim() || '';
          const fullAddress = `${postcodeEl?.textContent?.trim() || ''} ${cityEl?.textContent?.trim() || ''}`.trim();
          const [postcode, ...cityParts] = fullAddress.split(' ');

          return {
            name,
            address,
            postcode: postcode || '',
            city: cityParts.join(' ') || '',
            lat: parseFloat(card.getAttribute('data-lat') || '0'),
            lng: parseFloat(card.getAttribute('data-lng') || '0'),
            opening_hours: {} as Record<string, string>,
          };
        })
    );

    return stores.filter((s) => s.name && s.address);
  }
}
