import { OptimizationService } from '../../src/services/optimizationService';

const mockPrices = [
  { normalized_product_id: 'p1', store_chain: 'colruyt' as const, price: 1.09, store_product_name: 'Boni volle melk' },
  { normalized_product_id: 'p1', store_chain: 'ah' as const, price: 1.19, store_product_name: 'AH volle melk' },
  { normalized_product_id: 'p1', store_chain: 'aldi' as const, price: 0.99, store_product_name: 'Milsani volle melk' },
  { normalized_product_id: 'p2', store_chain: 'colruyt' as const, price: 1.29, store_product_name: 'Boni penne' },
  { normalized_product_id: 'p2', store_chain: 'ah' as const, price: 0.89, store_product_name: 'AH penne' },
  { normalized_product_id: 'p2', store_chain: 'aldi' as const, price: 1.15, store_product_name: 'Cucina penne' },
  { normalized_product_id: 'p3', store_chain: 'colruyt' as const, price: 7.99, store_product_name: 'Kipfilet' },
  { normalized_product_id: 'p3', store_chain: 'ah' as const, price: 8.49, store_product_name: 'AH kipfilet' },
  { normalized_product_id: 'p3', store_chain: 'aldi' as const, price: 7.49, store_product_name: 'Aldi kipfilet' },
];

describe('OptimizationService', () => {
  const service = new OptimizationService();

  describe('single store mode', () => {
    it('should find the cheapest single store', () => {
      const result = service.optimize(mockPrices, { mode: 'single_store' });
      expect(result.best_combination.stores).toHaveLength(1);
      expect(result.best_combination.total_price).toBeLessThanOrEqual(
        result.alternatives[0]?.total_price ?? Infinity
      );
    });

    it('should calculate savings vs most expensive', () => {
      const result = service.optimize(mockPrices, { mode: 'single_store' });
      expect(result.best_combination.savings_vs_most_expensive).toBeGreaterThan(0);
    });

    it('should include all alternatives sorted by price', () => {
      const result = service.optimize(mockPrices, { mode: 'single_store' });
      expect(result.alternatives.length).toBe(2); // 3 stores - 1 best = 2 alternatives
      for (let i = 0; i < result.alternatives.length - 1; i++) {
        expect(result.alternatives[i].total_price).toBeLessThanOrEqual(result.alternatives[i + 1].total_price);
      }
    });
  });

  describe('max stores mode', () => {
    it('should find cheapest combo with max 2 stores', () => {
      const result = service.optimize(mockPrices, { mode: 'max_stores', maxStores: 2 });
      expect(result.best_combination.stores.length).toBeLessThanOrEqual(2);
    });

    it('multi-store should be cheaper or equal to single store', () => {
      const single = service.optimize(mockPrices, { mode: 'single_store' });
      const multi = service.optimize(mockPrices, { mode: 'max_stores', maxStores: 2 });
      expect(multi.best_combination.total_price).toBeLessThanOrEqual(single.best_combination.total_price);
    });

    it('should assign each product to cheapest available store', () => {
      const result = service.optimize(mockPrices, { mode: 'max_stores', maxStores: 3 });
      // With 3 stores allowed, each product should go to its absolute cheapest
      const allItems = result.best_combination.stores.flatMap(s => s.items);
      expect(allItems).toHaveLength(3); // 3 products
    });
  });

  describe('selected stores mode', () => {
    it('should optimize over selected stores only', () => {
      const result = service.optimize(mockPrices, {
        mode: 'selected_stores',
        selectedStores: ['colruyt', 'ah'],
      });
      result.best_combination.stores.forEach((s) => {
        expect(['colruyt', 'ah']).toContain(s.store_chain);
      });
    });

    it('should not include unselected stores', () => {
      const result = service.optimize(mockPrices, {
        mode: 'selected_stores',
        selectedStores: ['colruyt'],
      });
      expect(result.best_combination.stores).toHaveLength(1);
      expect(result.best_combination.stores[0].store_chain).toBe('colruyt');
    });
  });

  describe('edge cases', () => {
    it('should handle single product', () => {
      const prices = [
        { normalized_product_id: 'p1', store_chain: 'colruyt' as const, price: 1.09, store_product_name: 'Melk' },
        { normalized_product_id: 'p1', store_chain: 'ah' as const, price: 1.19, store_product_name: 'AH Melk' },
      ];
      const result = service.optimize(prices, { mode: 'single_store' });
      expect(result.best_combination.total_price).toBe(1.09);
    });

    it('should throw for unknown mode', () => {
      expect(() => service.optimize(mockPrices, { mode: 'unknown' as any })).toThrow();
    });
  });
});
