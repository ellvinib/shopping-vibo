import { MatchingService } from '../../src/services/matchingService';

// Create a proper mock for knex chainable API
function createMockDb(returnData: any = []) {
  const chain: any = {};
  const methods = [
    'whereILike',
    'orWhereILike',
    'limit',
    'orderBy',
    'where',
    'whereNull',
    'whereNotNull',
    'first',
    'join',
    'select',
    'returning',
    'update',
  ];
  methods.forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(chain);
  });
  // Make the chain thenable so async/await resolves to returnData
  chain.then = (resolve: any) => resolve(returnData);

  const mockDb = jest.fn().mockReturnValue(chain) as any;
  return { mockDb, chain };
}

describe('MatchingService', () => {
  describe('extractKeywords', () => {
    let service: MatchingService;

    beforeEach(() => {
      const { mockDb } = createMockDb();
      service = new MatchingService(mockDb);
    });

    it('should extract meaningful words from product name', () => {
      const result = service.extractKeywords('Volle melk halfvol');
      expect(result).toEqual(['volle', 'melk', 'halfvol']);
    });

    it('should remove volume/weight patterns', () => {
      const result = service.extractKeywords('Melk 500ml halfvol');
      expect(result).toEqual(['melk', 'halfvol']);
    });

    it('should remove weight patterns with spaces', () => {
      const result = service.extractKeywords('Kaas 200 g belegen');
      expect(result).toEqual(['kaas', 'belegen']);
    });

    it('should remove stuks pattern', () => {
      const result = service.extractKeywords('Eieren 6 stuks vrije uitloop');
      expect(result).toEqual(['eieren', 'vrije', 'uitloop']);
    });

    it('should remove Dutch stop words', () => {
      const result = service.extractKeywords('Melk van de boerderij');
      expect(result).toEqual(['melk', 'boerderij']);
    });

    it('should filter words shorter than 3 characters', () => {
      const result = service.extractKeywords('AH Melk ui ei');
      expect(result).toEqual(['melk']);
    });

    it('should remove special characters', () => {
      const result = service.extractKeywords('Coca-Cola Zero (blik)');
      expect(result).toEqual(['cocacola', 'zero', 'blik']);
    });

    it('should handle empty string', () => {
      const result = service.extractKeywords('');
      expect(result).toEqual([]);
    });

    it('should convert to lowercase', () => {
      const result = service.extractKeywords('MELK Volle');
      expect(result).toEqual(['melk', 'volle']);
    });

    it('should handle complex product names', () => {
      const result = service.extractKeywords('Everyday Sinaasappelsap 1l met pulp');
      expect(result).toEqual(['everyday', 'sinaasappelsap', 'pulp']);
    });

    it('should handle kg patterns', () => {
      const result = service.extractKeywords('Aardappelen vastkokend 2kg');
      expect(result).toEqual(['aardappelen', 'vastkokend']);
    });

    it('should handle cl patterns', () => {
      const result = service.extractKeywords('Bier blond 33cl');
      expect(result).toEqual(['bier', 'blond']);
    });
  });

  describe('matchProduct', () => {
    it('should try EAN barcode match first when barcode provided', async () => {
      const matchedProduct = { id: 'np-1', name: 'Volle Melk' };
      const { mockDb, chain } = createMockDb();
      // Override first() to return the matched product
      chain.first = jest.fn().mockReturnValue({
        ...chain,
        then: (resolve: any) => resolve(matchedProduct),
      });

      const service = new MatchingService(mockDb);
      const result = await service.matchProduct({
        ean_barcode: '5410188000001',
        store_product_name: 'AH Volle Melk 1L',
        category: 'Zuivel',
      });

      expect(result).toEqual(matchedProduct);
      expect(mockDb).toHaveBeenCalledWith('store_products');
      expect(chain.join).toHaveBeenCalledWith(
        'normalized_products',
        'normalized_products.id',
        'store_products.normalized_product_id'
      );
      expect(chain.where).toHaveBeenCalledWith('store_products.ean_barcode', '5410188000001');
      expect(chain.whereNotNull).toHaveBeenCalledWith('store_products.normalized_product_id');
    });

    it('should fall back to fuzzy match when EAN match returns null', async () => {
      const fuzzyMatch = { id: 'np-2', name: 'Halfvolle Melk' };

      // Track call count to return different results per table
      let callCount = 0;
      const chain: any = {};
      const methods = [
        'whereILike', 'where', 'whereNull', 'whereNotNull',
        'join', 'select', 'first', 'limit', 'orderBy', 'update',
      ];
      methods.forEach((m) => {
        chain[m] = jest.fn().mockReturnValue(chain);
      });

      const mockDb = jest.fn().mockImplementation((table: string) => {
        callCount++;
        if (callCount === 1) {
          // First call: store_products EAN lookup → no match
          const eanChain: any = { ...chain };
          methods.forEach((m) => {
            eanChain[m] = jest.fn().mockReturnValue(eanChain);
          });
          eanChain.first = jest.fn().mockReturnValue({
            then: (resolve: any) => resolve(undefined),
          });
          return eanChain;
        }
        // Second call: normalized_products fuzzy → match
        const fuzzyChain: any = { ...chain };
        methods.forEach((m) => {
          fuzzyChain[m] = jest.fn().mockReturnValue(fuzzyChain);
        });
        fuzzyChain.first = jest.fn().mockReturnValue({
          then: (resolve: any) => resolve(fuzzyMatch),
        });
        return fuzzyChain;
      }) as any;

      const service = new MatchingService(mockDb);
      const result = await service.matchProduct({
        ean_barcode: '0000000000000',
        store_product_name: 'Halfvolle Melk 1L',
        category: 'Zuivel',
      });

      expect(result).toEqual(fuzzyMatch);
      // First call is store_products (EAN), second is normalized_products (fuzzy)
      expect(mockDb).toHaveBeenCalledWith('store_products');
      expect(mockDb).toHaveBeenCalledWith('normalized_products');
    });

    it('should skip EAN match when barcode is null', async () => {
      const fuzzyMatch = { id: 'np-3', name: 'Brood' };
      const { mockDb, chain } = createMockDb();
      chain.first = jest.fn().mockReturnValue({
        ...chain,
        then: (resolve: any) => resolve(fuzzyMatch),
      });

      const service = new MatchingService(mockDb);
      const result = await service.matchProduct({
        ean_barcode: null,
        store_product_name: 'Volkoren brood',
        category: 'Bakkerij',
      });

      expect(result).toEqual(fuzzyMatch);
      // Should query normalized_products directly (not store_products for EAN)
      expect(mockDb).toHaveBeenCalledWith('normalized_products');
    });

    it('should return null when no match found', async () => {
      const { mockDb, chain } = createMockDb();
      chain.first = jest.fn().mockReturnValue({
        ...chain,
        then: (resolve: any) => resolve(undefined),
      });

      const service = new MatchingService(mockDb);
      const result = await service.matchProduct({
        ean_barcode: null,
        store_product_name: 'Onbekend product xyz',
        category: 'Overig',
      });

      expect(result).toBeNull();
    });

    it('should use category filter in fuzzy match when category is provided', async () => {
      const { mockDb, chain } = createMockDb();
      chain.first = jest.fn().mockReturnValue({
        ...chain,
        then: (resolve: any) => resolve(undefined),
      });

      const service = new MatchingService(mockDb);
      await service.matchProduct({
        ean_barcode: null,
        store_product_name: 'Verse melk',
        category: 'Zuivel',
      });

      expect(chain.whereILike).toHaveBeenCalledWith('category', '%Zuivel%');
    });

    it('should use up to 3 keywords in fuzzy match', async () => {
      const { mockDb, chain } = createMockDb();
      chain.first = jest.fn().mockReturnValue({
        ...chain,
        then: (resolve: any) => resolve(undefined),
      });

      const service = new MatchingService(mockDb);
      await service.matchProduct({
        ean_barcode: null,
        store_product_name: 'Verse halfvolle melk biologisch liter',
        category: '',
      });

      // extractKeywords('Verse halfvolle melk biologisch liter') => ['verse', 'halfvolle', 'melk', 'biologisch', 'liter']
      // Only first 3 used
      expect(chain.whereILike).toHaveBeenCalledWith('name', '%verse%');
      expect(chain.whereILike).toHaveBeenCalledWith('name', '%halfvolle%');
      expect(chain.whereILike).toHaveBeenCalledWith('name', '%melk%');
      // Should be called exactly 3 times for name (no category since empty string)
      expect(chain.whereILike).toHaveBeenCalledTimes(3);
    });
  });

  describe('getUnmatched', () => {
    it('should query store_products with null normalized_product_id', async () => {
      const unmatched = [
        { id: 'sp-1', store_product_name: 'Unknown Product' },
      ];
      const { mockDb, chain } = createMockDb(unmatched);
      const service = new MatchingService(mockDb);
      const result = await service.getUnmatched();

      expect(mockDb).toHaveBeenCalledWith('store_products');
      expect(chain.whereNull).toHaveBeenCalledWith('normalized_product_id');
      expect(chain.orderBy).toHaveBeenCalledWith('last_scraped_at', 'desc');
      expect(chain.limit).toHaveBeenCalledWith(50);
      expect(result).toEqual(unmatched);
    });

    it('should accept custom limit', async () => {
      const { mockDb, chain } = createMockDb([]);
      const service = new MatchingService(mockDb);
      await service.getUnmatched(10);

      expect(chain.limit).toHaveBeenCalledWith(10);
    });
  });

  describe('manualMatch', () => {
    it('should update store product with normalized product id', async () => {
      const { mockDb, chain } = createMockDb();
      chain.update = jest.fn().mockReturnValue({
        then: (resolve: any) => resolve(1),
      });

      const service = new MatchingService(mockDb);
      await service.manualMatch('sp-1', 'np-1');

      expect(mockDb).toHaveBeenCalledWith('store_products');
      expect(chain.where).toHaveBeenCalledWith({ id: 'sp-1' });
      expect(chain.update).toHaveBeenCalledWith({ normalized_product_id: 'np-1' });
    });
  });
});
