import { ShoppingListService } from '../../src/services/shoppingListService';

// Create a proper mock for knex chainable API (same pattern as productService tests)
function createMockDb(returnData: any = []) {
  const chain: any = {};
  const methods = [
    'where',
    'first',
    'join',
    'select',
    'orderBy',
    'insert',
    'update',
    'delete',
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

describe('ShoppingListService', () => {
  describe('create', () => {
    it('should create a shopping list with default name', async () => {
      const createdList = {
        id: 'list-1',
        user_id: null,
        session_token: 'session-abc',
        name: 'Mijn lijstje',
      };
      const { mockDb, chain } = createMockDb([createdList]);
      const service = new ShoppingListService(mockDb);

      const result = await service.create({ sessionToken: 'session-abc' });

      expect(mockDb).toHaveBeenCalledWith('shopping_lists');
      expect(chain.insert).toHaveBeenCalledWith({
        user_id: null,
        session_token: 'session-abc',
        name: 'Mijn lijstje',
      });
      expect(chain.returning).toHaveBeenCalledWith('*');
      expect(result).toEqual(createdList);
    });

    it('should create a shopping list with custom name and userId', async () => {
      const createdList = {
        id: 'list-2',
        user_id: 'user-1',
        session_token: null,
        name: 'Weekboodschappen',
      };
      const { mockDb, chain } = createMockDb([createdList]);
      const service = new ShoppingListService(mockDb);

      const result = await service.create({
        userId: 'user-1',
        name: 'Weekboodschappen',
      });

      expect(chain.insert).toHaveBeenCalledWith({
        user_id: 'user-1',
        session_token: null,
        name: 'Weekboodschappen',
      });
      expect(result).toEqual(createdList);
    });

    it('should default name to "Mijn lijstje" when not provided', async () => {
      const { mockDb, chain } = createMockDb([{ id: 'list-3', name: 'Mijn lijstje' }]);
      const service = new ShoppingListService(mockDb);

      await service.create({});

      expect(chain.insert).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Mijn lijstje' })
      );
    });
  });

  describe('getById', () => {
    it('should return a shopping list by id', async () => {
      const list = {
        id: 'list-1',
        user_id: 'user-1',
        session_token: null,
        name: 'Mijn lijstje',
      };
      const { mockDb, chain } = createMockDb(list);
      const service = new ShoppingListService(mockDb);

      const result = await service.getById('list-1');

      expect(mockDb).toHaveBeenCalledWith('shopping_lists');
      expect(chain.where).toHaveBeenCalledWith({ id: 'list-1' });
      expect(chain.first).toHaveBeenCalled();
    });

    it('should return undefined when list not found', async () => {
      const { mockDb, chain } = createMockDb([]);
      chain.first = jest.fn().mockReturnValue({
        ...chain,
        then: (resolve: any) => resolve(undefined),
      });
      const service = new ShoppingListService(mockDb);

      const result = await service.getById('nonexistent');

      expect(result).toBeUndefined();
    });
  });

  describe('getItems', () => {
    it('should return items for a shopping list with product details', async () => {
      const items = [
        {
          id: 'item-1',
          shopping_list_id: 'list-1',
          normalized_product_id: 'prod-1',
          quantity: 2,
          sort_order: 0,
          name: 'Volle melk',
          category: 'Zuivel > Melk',
          unit_of_measure: 'L',
        },
      ];
      const { mockDb, chain } = createMockDb(items);
      const service = new ShoppingListService(mockDb);

      const result = await service.getItems('list-1');

      expect(mockDb).toHaveBeenCalledWith('shopping_list_items');
      expect(chain.join).toHaveBeenCalledWith(
        'normalized_products',
        'normalized_products.id',
        'shopping_list_items.normalized_product_id'
      );
      expect(chain.where).toHaveBeenCalledWith(
        'shopping_list_items.shopping_list_id',
        'list-1'
      );
      expect(chain.select).toHaveBeenCalledWith(
        'shopping_list_items.*',
        'normalized_products.name',
        'normalized_products.category',
        'normalized_products.unit_of_measure'
      );
      expect(chain.orderBy).toHaveBeenCalledWith('shopping_list_items.sort_order');
      expect(result).toEqual(items);
    });

    it('should return empty array when list has no items', async () => {
      const { mockDb } = createMockDb([]);
      const service = new ShoppingListService(mockDb);

      const result = await service.getItems('list-empty');

      expect(result).toEqual([]);
    });
  });

  describe('addItem', () => {
    it('should add an item to a shopping list', async () => {
      const createdItem = {
        id: 'item-1',
        shopping_list_id: 'list-1',
        normalized_product_id: 'prod-1',
        quantity: 3,
      };
      const { mockDb, chain } = createMockDb([createdItem]);
      const service = new ShoppingListService(mockDb);

      const result = await service.addItem('list-1', {
        productId: 'prod-1',
        quantity: 3,
      });

      expect(mockDb).toHaveBeenCalledWith('shopping_list_items');
      expect(chain.insert).toHaveBeenCalledWith({
        shopping_list_id: 'list-1',
        normalized_product_id: 'prod-1',
        quantity: 3,
      });
      expect(chain.returning).toHaveBeenCalledWith('*');
      expect(result).toEqual(createdItem);
    });
  });

  describe('updateItem', () => {
    it('should update quantity of an item', async () => {
      const updatedItem = {
        id: 'item-1',
        shopping_list_id: 'list-1',
        normalized_product_id: 'prod-1',
        quantity: 5,
        sort_order: 0,
      };
      const { mockDb, chain } = createMockDb([updatedItem]);
      const service = new ShoppingListService(mockDb);

      const result = await service.updateItem('list-1', 'item-1', { quantity: 5 });

      expect(mockDb).toHaveBeenCalledWith('shopping_list_items');
      expect(chain.where).toHaveBeenCalledWith({
        id: 'item-1',
        shopping_list_id: 'list-1',
      });
      expect(chain.update).toHaveBeenCalledWith({ quantity: 5 });
      expect(chain.returning).toHaveBeenCalledWith('*');
      expect(result).toEqual(updatedItem);
    });

    it('should update sort_order of an item', async () => {
      const updatedItem = {
        id: 'item-1',
        shopping_list_id: 'list-1',
        normalized_product_id: 'prod-1',
        quantity: 2,
        sort_order: 3,
      };
      const { mockDb, chain } = createMockDb([updatedItem]);
      const service = new ShoppingListService(mockDb);

      const result = await service.updateItem('list-1', 'item-1', { sort_order: 3 });

      expect(chain.update).toHaveBeenCalledWith({ sort_order: 3 });
      expect(result).toEqual(updatedItem);
    });
  });

  describe('removeItem', () => {
    it('should delete an item from a shopping list', async () => {
      const { mockDb, chain } = createMockDb(undefined);
      const service = new ShoppingListService(mockDb);

      await service.removeItem('list-1', 'item-1');

      expect(mockDb).toHaveBeenCalledWith('shopping_list_items');
      expect(chain.where).toHaveBeenCalledWith({
        id: 'item-1',
        shopping_list_id: 'list-1',
      });
      expect(chain.delete).toHaveBeenCalled();
    });
  });
});
