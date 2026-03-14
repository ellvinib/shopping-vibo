export type StoreChain = 'colruyt' | 'ah' | 'delhaize' | 'aldi' | 'carrefour';

export interface PriceEntry {
  normalized_product_id: string;
  store_chain: StoreChain;
  price: number;
  store_product_name: string;
}

export interface OptimizeOptions {
  mode: 'single_store' | 'max_stores' | 'selected_stores';
  maxStores?: number;
  selectedStores?: string[];
}

export interface StoreAllocation {
  store_chain: string;
  items: { product_id: string; product_name: string; price: number }[];
  subtotal: number;
}

export interface OptimizeResult {
  mode: string;
  best_combination: {
    total_price: number;
    savings_vs_most_expensive: number;
    stores: StoreAllocation[];
  };
  alternatives: {
    total_price: number;
    stores: StoreAllocation[];
  }[];
}

export class OptimizationService {
  optimize(prices: PriceEntry[], options: OptimizeOptions): OptimizeResult {
    const productIds = [...new Set(prices.map((p) => p.normalized_product_id))];
    const chains = [...new Set(prices.map((p) => p.store_chain))];

    switch (options.mode) {
      case 'single_store':
        return this.optimizeSingleStore(prices, productIds, chains);
      case 'max_stores':
        return this.optimizeMaxStores(prices, productIds, chains, options.maxStores || 2);
      case 'selected_stores':
        return this.optimizeSelectedStores(prices, productIds, options.selectedStores || []);
      default:
        throw new Error(`Unknown mode: ${options.mode}`);
    }
  }

  private optimizeSingleStore(prices: PriceEntry[], productIds: string[], chains: string[]): OptimizeResult {
    const storeResults = chains.map((chain) => {
      const items = productIds.map((pid) => {
        const entry = prices.find((p) => p.normalized_product_id === pid && p.store_chain === chain);
        return entry
          ? { product_id: pid, product_name: entry.store_product_name, price: entry.price }
          : null;
      }).filter(Boolean) as { product_id: string; product_name: string; price: number }[];

      const subtotal = items.reduce((sum, i) => sum + i.price, 0);
      return { store_chain: chain, items, subtotal };
    });

    storeResults.sort((a, b) => a.subtotal - b.subtotal);
    const best = storeResults[0];
    const worst = storeResults[storeResults.length - 1];

    return {
      mode: 'single_store',
      best_combination: {
        total_price: Math.round(best.subtotal * 100) / 100,
        savings_vs_most_expensive: Math.round((worst.subtotal - best.subtotal) * 100) / 100,
        stores: [best],
      },
      alternatives: storeResults.slice(1).map((s) => ({
        total_price: Math.round(s.subtotal * 100) / 100,
        stores: [s],
      })),
    };
  }

  private optimizeMaxStores(prices: PriceEntry[], productIds: string[], chains: string[], maxStores: number): OptimizeResult {
    const combos = this.getCombinations(chains, maxStores);
    const results = combos.map((combo) => this.calculateComboPrice(prices, productIds, combo));
    results.sort((a, b) => a.total_price - b.total_price);

    const best = results[0];
    const singleStoreResult = this.optimizeSingleStore(prices, productIds, chains);
    const worst = singleStoreResult.alternatives[singleStoreResult.alternatives.length - 1] || singleStoreResult.best_combination;

    return {
      mode: 'max_stores',
      best_combination: {
        ...best,
        savings_vs_most_expensive: Math.round((worst.total_price - best.total_price) * 100) / 100,
      },
      alternatives: results.slice(1, 5),
    };
  }

  private optimizeSelectedStores(prices: PriceEntry[], productIds: string[], selectedStores: string[]): OptimizeResult {
    const filteredPrices = prices.filter((p) => selectedStores.includes(p.store_chain));
    const result = this.calculateComboPrice(filteredPrices, productIds, selectedStores);

    return {
      mode: 'selected_stores',
      best_combination: {
        ...result,
        savings_vs_most_expensive: 0,
      },
      alternatives: [],
    };
  }

  private calculateComboPrice(prices: PriceEntry[], productIds: string[], stores: string[]) {
    const storeAllocations: Record<string, StoreAllocation> = {};
    stores.forEach((s) => {
      storeAllocations[s] = { store_chain: s, items: [], subtotal: 0 };
    });

    productIds.forEach((pid) => {
      const options = prices
        .filter((p) => p.normalized_product_id === pid && stores.includes(p.store_chain))
        .sort((a, b) => a.price - b.price);

      if (options.length > 0) {
        const cheapest = options[0];
        storeAllocations[cheapest.store_chain].items.push({
          product_id: pid,
          product_name: cheapest.store_product_name,
          price: cheapest.price,
        });
        storeAllocations[cheapest.store_chain].subtotal += cheapest.price;
      }
    });

    const activeStores = Object.values(storeAllocations).filter((s) => s.items.length > 0);
    const total = activeStores.reduce((sum, s) => sum + s.subtotal, 0);

    return {
      total_price: Math.round(total * 100) / 100,
      stores: activeStores,
    };
  }

  private getCombinations(arr: string[], maxSize: number): string[][] {
    const results: string[][] = [];
    for (let size = 1; size <= Math.min(maxSize, arr.length); size++) {
      this.combine(arr, size, 0, [], results);
    }
    return results;
  }

  private combine(arr: string[], size: number, start: number, current: string[], results: string[][]) {
    if (current.length === size) {
      results.push([...current]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      current.push(arr[i]);
      this.combine(arr, size, i + 1, current, results);
      current.pop();
    }
  }
}
