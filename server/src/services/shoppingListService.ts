import { Knex } from 'knex';

export class ShoppingListService {
  constructor(private db: Knex) {}

  async create(opts: { userId?: string; sessionToken?: string; name?: string }) {
    const [list] = await this.db('shopping_lists')
      .insert({
        user_id: opts.userId || null,
        session_token: opts.sessionToken || null,
        name: opts.name || 'Mijn lijstje',
      })
      .returning('*');
    return list;
  }

  async getById(id: string) {
    return this.db('shopping_lists').where({ id }).first();
  }

  async getItems(listId: string) {
    return this.db('shopping_list_items')
      .join('normalized_products', 'normalized_products.id', 'shopping_list_items.normalized_product_id')
      .where('shopping_list_items.shopping_list_id', listId)
      .select('shopping_list_items.*', 'normalized_products.name', 'normalized_products.category', 'normalized_products.unit_of_measure')
      .orderBy('shopping_list_items.sort_order');
  }

  async addItem(listId: string, item: { productId: string; quantity: number }) {
    const [created] = await this.db('shopping_list_items')
      .insert({
        shopping_list_id: listId,
        normalized_product_id: item.productId,
        quantity: item.quantity,
      })
      .returning('*');
    return created;
  }

  async updateItem(listId: string, itemId: string, updates: { quantity?: number; sort_order?: number }) {
    const [updated] = await this.db('shopping_list_items')
      .where({ id: itemId, shopping_list_id: listId })
      .update(updates)
      .returning('*');
    return updated;
  }

  async removeItem(listId: string, itemId: string) {
    await this.db('shopping_list_items')
      .where({ id: itemId, shopping_list_id: listId })
      .delete();
  }
}
