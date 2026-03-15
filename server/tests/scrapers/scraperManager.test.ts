import { ScraperManager } from '../../src/scrapers/scraperManager';
import { ScrapedProduct } from '../../src/scrapers/baseScraper';

function createMockDb() {
  const chain: any = {};
  const methods = ['where', 'first', 'insert', 'update', 'returning'];
  methods.forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(chain);
  });
  chain.then = (resolve: any) => resolve(undefined);

  const mockDb = jest.fn().mockReturnValue(chain) as any;
  return { mockDb, chain };
}

describe('ScraperManager', () => {
  describe('upsertProducts', () => {
    it('should insert new product and log initial price', async () => {
      const { mockDb, chain } = createMockDb();

      // First call: store_products query returns no existing product
      const storeProductsChain: any = {};
      ['where', 'first', 'insert', 'update', 'returning'].forEach((m) => {
        storeProductsChain[m] = jest.fn().mockReturnValue(storeProductsChain);
      });
      storeProductsChain.then = (resolve: any) => resolve(undefined); // no existing

      // Insert returning mock
      storeProductsChain.insert = jest.fn().mockReturnValue({
        returning: jest.fn().mockReturnValue({
          then: (resolve: any) => resolve([{ id: 'new-product-id' }]),
        }),
      });

      // price_history insert
      const priceHistoryChain: any = {};
      ['insert'].forEach((m) => {
        priceHistoryChain[m] = jest.fn().mockReturnValue({
          then: (resolve: any) => resolve(undefined),
        });
      });

      let callCount = 0;
      mockDb.mockImplementation((table: string) => {
        if (table === 'store_products') {
          callCount++;
          if (callCount === 1) {
            // First call: check existing
            return storeProductsChain;
          }
          // Second call: insert
          return storeProductsChain;
        }
        if (table === 'price_history') {
          return priceHistoryChain;
        }
        return chain;
      });

      const manager = new ScraperManager(mockDb);
      const product: ScrapedProduct = {
        store_product_name: 'Boni Volle Melk',
        brand: 'Boni',
        price: 1.09,
        price_per_unit: 1.09,
        promo_price: null,
        promo_description: null,
        image_url: 'https://colruyt.be/img/melk.jpg',
        product_url: 'https://colruyt.be/nl/producten/melk/123',
        ean_barcode: '5400141000001',
        category: 'Zuivel',
      };

      await manager.upsertProducts('colruyt', [product]);

      // Should have queried store_products to check for existing
      expect(mockDb).toHaveBeenCalledWith('store_products');
      expect(storeProductsChain.where).toHaveBeenCalledWith({
        store_chain: 'colruyt',
        product_url: 'https://colruyt.be/nl/producten/melk/123',
      });
    });

    it('should update existing product and log price change', async () => {
      const { mockDb, chain } = createMockDb();

      const existingProduct = {
        id: 'existing-id',
        price: '0.99', // old price, different from new
        store_chain: 'colruyt',
        product_url: 'https://colruyt.be/nl/producten/melk/123',
      };

      // store_products: first call returns existing, second call for update
      const storeProductsChain: any = {};
      ['where', 'first', 'update'].forEach((m) => {
        storeProductsChain[m] = jest.fn().mockReturnValue(storeProductsChain);
      });

      let storeCallCount = 0;
      const storeProductsMock = () => {
        storeCallCount++;
        if (storeCallCount === 1) {
          // Check existing — resolve with existing product
          storeProductsChain.then = (resolve: any) => resolve(existingProduct);
        } else {
          // Update call
          storeProductsChain.then = (resolve: any) => resolve(1);
        }
        return storeProductsChain;
      };

      const priceHistoryChain: any = {};
      priceHistoryChain.insert = jest.fn().mockReturnValue({
        then: (resolve: any) => resolve(undefined),
      });

      mockDb.mockImplementation((table: string) => {
        if (table === 'store_products') return storeProductsMock();
        if (table === 'price_history') return priceHistoryChain;
        return chain;
      });

      const manager = new ScraperManager(mockDb);
      const product: ScrapedProduct = {
        store_product_name: 'Boni Volle Melk',
        brand: 'Boni',
        price: 1.09,
        price_per_unit: 1.09,
        promo_price: null,
        promo_description: null,
        image_url: 'https://colruyt.be/img/melk.jpg',
        product_url: 'https://colruyt.be/nl/producten/melk/123',
        ean_barcode: '5400141000001',
        category: 'Zuivel',
      };

      await manager.upsertProducts('colruyt', [product]);

      // Should have queried for existing
      expect(storeProductsChain.where).toHaveBeenCalledWith({
        store_chain: 'colruyt',
        product_url: 'https://colruyt.be/nl/producten/melk/123',
      });

      // Should have updated the product
      expect(storeProductsChain.update).toHaveBeenCalledWith(
        expect.objectContaining({
          store_product_name: 'Boni Volle Melk',
          price: 1.09,
          in_stock: true,
        })
      );

      // Should have logged price change since 0.99 !== 1.09
      expect(mockDb).toHaveBeenCalledWith('price_history');
      expect(priceHistoryChain.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          store_product_id: 'existing-id',
          price: 1.09,
        })
      );
    });

    it('should not log price history when price unchanged', async () => {
      const { mockDb, chain } = createMockDb();

      const existingProduct = {
        id: 'existing-id',
        price: '1.09', // same as new price
        store_chain: 'colruyt',
        product_url: 'https://colruyt.be/nl/producten/melk/123',
      };

      const storeProductsChain: any = {};
      ['where', 'first', 'update'].forEach((m) => {
        storeProductsChain[m] = jest.fn().mockReturnValue(storeProductsChain);
      });

      let storeCallCount = 0;
      mockDb.mockImplementation((table: string) => {
        if (table === 'store_products') {
          storeCallCount++;
          if (storeCallCount === 1) {
            storeProductsChain.then = (resolve: any) => resolve(existingProduct);
          } else {
            storeProductsChain.then = (resolve: any) => resolve(1);
          }
          return storeProductsChain;
        }
        return chain;
      });

      const manager = new ScraperManager(mockDb);
      const product: ScrapedProduct = {
        store_product_name: 'Boni Volle Melk',
        brand: 'Boni',
        price: 1.09,
        price_per_unit: 1.09,
        promo_price: null,
        promo_description: null,
        image_url: 'https://colruyt.be/img/melk.jpg',
        product_url: 'https://colruyt.be/nl/producten/melk/123',
        ean_barcode: '5400141000001',
        category: 'Zuivel',
      };

      await manager.upsertProducts('colruyt', [product]);

      // Should NOT have called price_history since price didn't change
      expect(mockDb).not.toHaveBeenCalledWith('price_history');
    });

    it('should do nothing when no db is provided', async () => {
      const manager = new ScraperManager();
      const product: ScrapedProduct = {
        store_product_name: 'Test',
        brand: null,
        price: 1.0,
        price_per_unit: null,
        promo_price: null,
        promo_description: null,
        image_url: null,
        product_url: 'https://test.be/p/1',
        ean_barcode: null,
        category: 'Test',
      };

      // Should not throw
      await manager.upsertProducts('colruyt', [product]);
    });
  });
});
