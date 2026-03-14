import { Knex } from 'knex';

export interface NormalizedProduct {
  id: string;
  name: string;
  category: string;
  attributes: Record<string, string>;
  quality_tier: 'budget' | 'standard' | 'premium';
  unit_of_measure: string;
}

export class ProductService {
  constructor(private db: Knex) {}

  async search(query: string, limit = 20): Promise<NormalizedProduct[]> {
    return this.db('normalized_products')
      .whereILike('name', `%${query}%`)
      .orWhereILike('category', `%${query}%`)
      .limit(limit)
      .orderBy('name');
  }

  async getById(id: string): Promise<NormalizedProduct | undefined> {
    return this.db('normalized_products').where({ id }).first();
  }

  async getPricesForProduct(productId: string) {
    return this.db('store_products')
      .where({ normalized_product_id: productId, in_stock: true })
      .orderBy('price', 'asc');
  }

  async getPriceHistory(productId: string, days = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    return this.db('price_history')
      .join('store_products', 'store_products.id', 'price_history.store_product_id')
      .where('store_products.normalized_product_id', productId)
      .where('price_history.recorded_at', '>=', since)
      .select('price_history.*', 'store_products.store_chain')
      .orderBy('price_history.recorded_at');
  }
}
