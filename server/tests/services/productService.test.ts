import { ProductService } from '../../src/services/productService';

// Create a proper mock for knex chainable API
function createMockDb(returnData: any = []) {
  const chain: any = {};
  const methods = [
    'whereILike',
    'orWhereILike',
    'limit',
    'orderBy',
    'where',
    'first',
    'join',
    'select',
    'returning',
  ];
  methods.forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(chain);
  });
  // Make the chain thenable so async/await resolves to returnData
  chain.then = (resolve: any) => resolve(returnData);

  const mockDb = jest.fn().mockReturnValue(chain) as any;
  return { mockDb, chain };
}

describe('ProductService', () => {
  describe('search', () => {
    it('should return products matching search query', async () => {
      const mockProducts = [
        {
          id: '1',
          name: 'Volle melk',
          category: 'Zuivel > Melk',
          attributes: {},
          quality_tier: 'standard',
          unit_of_measure: 'L',
        },
      ];
      const { mockDb } = createMockDb(mockProducts);
      const service = new ProductService(mockDb);
      const results = await service.search('melk');
      expect(results).toEqual(mockProducts);
      expect(mockDb).toHaveBeenCalledWith('normalized_products');
    });

    it('should return empty array for no matches', async () => {
      const { mockDb } = createMockDb([]);
      const service = new ProductService(mockDb);
      const results = await service.search('xyznonexistent');
      expect(results).toEqual([]);
    });

    it('should use limit of 20 by default', async () => {
      const { mockDb, chain } = createMockDb([]);
      const service = new ProductService(mockDb);
      await service.search('a');
      expect(chain.limit).toHaveBeenCalledWith(20);
    });

    it('should accept custom limit', async () => {
      const { mockDb, chain } = createMockDb([]);
      const service = new ProductService(mockDb);
      await service.search('a', 10);
      expect(chain.limit).toHaveBeenCalledWith(10);
    });

    it('should search by name and category using ILIKE', async () => {
      const { mockDb, chain } = createMockDb([]);
      const service = new ProductService(mockDb);
      await service.search('melk');
      expect(chain.whereILike).toHaveBeenCalledWith('name', '%melk%');
      expect(chain.orWhereILike).toHaveBeenCalledWith('category', '%melk%');
    });

    it('should order results by name', async () => {
      const { mockDb, chain } = createMockDb([]);
      const service = new ProductService(mockDb);
      await service.search('melk');
      expect(chain.orderBy).toHaveBeenCalledWith('name');
    });
  });

  describe('getById', () => {
    it('should return a product by id', async () => {
      const product = {
        id: '1',
        name: 'Volle melk',
        category: 'Zuivel > Melk',
        attributes: {},
        quality_tier: 'standard',
        unit_of_measure: 'L',
      };
      const { mockDb, chain } = createMockDb(product);
      const service = new ProductService(mockDb);
      const result = await service.getById('1');
      expect(mockDb).toHaveBeenCalledWith('normalized_products');
      expect(chain.where).toHaveBeenCalledWith({ id: '1' });
      expect(chain.first).toHaveBeenCalled();
    });

    it('should return undefined when product not found', async () => {
      const { mockDb, chain } = createMockDb([]);
      // Override first() to make the chain resolve to undefined (simulating no result)
      chain.first = jest.fn().mockReturnValue({
        ...chain,
        then: (resolve: any) => resolve(undefined),
      });
      const service = new ProductService(mockDb);
      const result = await service.getById('nonexistent');
      expect(result).toBeUndefined();
    });
  });

  describe('getPricesForProduct', () => {
    it('should query store_products with correct filters', async () => {
      const prices = [
        { id: 'sp1', price: 1.29, store_chain: 'ah' },
        { id: 'sp2', price: 1.35, store_chain: 'colruyt' },
      ];
      const { mockDb, chain } = createMockDb(prices);
      const service = new ProductService(mockDb);
      const result = await service.getPricesForProduct('prod-1');
      expect(mockDb).toHaveBeenCalledWith('store_products');
      expect(chain.where).toHaveBeenCalledWith({
        normalized_product_id: 'prod-1',
        in_stock: true,
      });
      expect(chain.orderBy).toHaveBeenCalledWith('price', 'asc');
      expect(result).toEqual(prices);
    });
  });

  describe('getPriceHistory', () => {
    it('should query price_history with join and date filter', async () => {
      const history = [
        { id: 'ph1', price: 1.29, store_chain: 'ah', recorded_at: '2024-01-01' },
      ];
      const { mockDb, chain } = createMockDb(history);
      const service = new ProductService(mockDb);
      const result = await service.getPriceHistory('prod-1', 30);
      expect(mockDb).toHaveBeenCalledWith('price_history');
      expect(chain.join).toHaveBeenCalledWith(
        'store_products',
        'store_products.id',
        'price_history.store_product_id'
      );
      expect(chain.select).toHaveBeenCalledWith(
        'price_history.*',
        'store_products.store_chain'
      );
      expect(chain.orderBy).toHaveBeenCalledWith('price_history.recorded_at');
      expect(result).toEqual(history);
    });

    it('should default to 30 days', async () => {
      const { mockDb, chain } = createMockDb([]);
      const service = new ProductService(mockDb);
      
      const beforeCall = new Date();
      beforeCall.setDate(beforeCall.getDate() - 30);
      
      await service.getPriceHistory('prod-1');
      
      // where is called twice: once for product id, once for date
      expect(chain.where).toHaveBeenCalledTimes(2);
      const dateCall = chain.where.mock.calls[1];
      expect(dateCall[0]).toBe('price_history.recorded_at');
      expect(dateCall[1]).toBe('>=');
      // The date should be approximately 30 days ago
      const sinceDate = dateCall[2] as Date;
      expect(sinceDate.getTime()).toBeGreaterThanOrEqual(beforeCall.getTime() - 1000);
      expect(sinceDate.getTime()).toBeLessThanOrEqual(new Date().getTime());
    });

    it('should accept custom days parameter', async () => {
      const { mockDb, chain } = createMockDb([]);
      const service = new ProductService(mockDb);
      
      const beforeCall = new Date();
      beforeCall.setDate(beforeCall.getDate() - 7);
      
      await service.getPriceHistory('prod-1', 7);
      
      const dateCall = chain.where.mock.calls[1];
      const sinceDate = dateCall[2] as Date;
      expect(sinceDate.getTime()).toBeGreaterThanOrEqual(beforeCall.getTime() - 1000);
    });
  });
});
