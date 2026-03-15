import { Knex } from 'knex';

export class MatchingService {
  constructor(private db: Knex) {}

  // Try to match a scraped product to a normalized product
  async matchProduct(scrapedProduct: {
    ean_barcode: string | null;
    store_product_name: string;
    category: string;
  }): Promise<{ id: string; name: string } | null> {
    // Layer 1: EAN barcode exact match
    if (scrapedProduct.ean_barcode) {
      const match = await this.db('store_products')
        .join('normalized_products', 'normalized_products.id', 'store_products.normalized_product_id')
        .where('store_products.ean_barcode', scrapedProduct.ean_barcode)
        .whereNotNull('store_products.normalized_product_id')
        .select('normalized_products.id', 'normalized_products.name')
        .first();
      if (match) return match;
    }

    // Layer 2: Fuzzy match by category + name keywords
    const keywords = this.extractKeywords(scrapedProduct.store_product_name);
    if (keywords.length > 0) {
      let query = this.db('normalized_products').select('id', 'name');

      if (scrapedProduct.category) {
        query = query.whereILike('category', `%${scrapedProduct.category}%`);
      }

      for (const keyword of keywords.slice(0, 3)) {
        query = query.whereILike('name', `%${keyword}%`);
      }

      const match = await query.first();
      if (match) return match;
    }

    // Layer 3: No match found — flag for manual review
    return null;
  }

  // Extract meaningful keywords from product name (strip brand, volume etc.)
  extractKeywords(name: string): string[] {
    const stopWords = ['de', 'het', 'een', 'van', 'voor', 'met', 'en', 'of', 'in', 'op', 'ml', 'cl', 'dl', 'l', 'g', 'kg', 'st', 'stuks'];
    const volumePattern = /\d+\s*(ml|cl|dl|l|g|kg|stuks?|st)\b/gi;

    const cleaned = name
      .toLowerCase()
      .replace(volumePattern, '')
      .replace(/[^\w\s]/g, '')
      .trim();

    return cleaned
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.includes(word));
  }

  // Get unmatched store products for admin review
  async getUnmatched(limit = 50) {
    return this.db('store_products')
      .whereNull('normalized_product_id')
      .orderBy('last_scraped_at', 'desc')
      .limit(limit);
  }

  // Manually link a store product to a normalized product
  async manualMatch(storeProductId: string, normalizedProductId: string) {
    await this.db('store_products')
      .where({ id: storeProductId })
      .update({ normalized_product_id: normalizedProductId });
  }
}
