import { StoreService } from '../../src/services/storeService';

// Create a proper mock for knex chainable API (following existing pattern)
function createMockDb(returnData: any = []) {
  const chain: any = {};
  const methods = [
    'select',
    'where',
    'first',
    'having',
    'orderBy',
  ];
  methods.forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(chain);
  });
  // Make the chain thenable so async/await resolves to returnData
  chain.then = (resolve: any) => resolve(returnData);

  const mockDb = jest.fn().mockReturnValue(chain) as any;
  mockDb.raw = jest.fn().mockReturnValue('haversine_sql');
  return { mockDb, chain };
}

describe('StoreService', () => {
  describe('findNearby', () => {
    it('should call db.raw with Haversine formula parameters', async () => {
      const stores = [
        { id: 's1', name: 'Albert Heijn Centrum', chain: 'ah', lat: 52.37, lng: 4.89, distance_km: 1.2 },
      ];
      const { mockDb, chain } = createMockDb(stores);
      const service = new StoreService(mockDb);

      const result = await service.findNearby(52.37, 4.90, 10);

      expect(mockDb).toHaveBeenCalledWith('stores');
      expect(chain.select).toHaveBeenCalledWith('*');
      expect(mockDb.raw).toHaveBeenCalled();
      // Verify the raw call includes latitude and longitude params
      const rawCall = mockDb.raw.mock.calls[0];
      expect(rawCall[1]).toEqual([52.37, 4.90, 52.37]);
      expect(result).toEqual(stores);
    });

    it('should filter by radius using having clause', async () => {
      const { mockDb, chain } = createMockDb([]);
      const service = new StoreService(mockDb);

      await service.findNearby(52.37, 4.90, 5);

      expect(chain.having).toHaveBeenCalledWith('distance_km', '<=', 5);
    });

    it('should order results by distance', async () => {
      const { mockDb, chain } = createMockDb([]);
      const service = new StoreService(mockDb);

      await service.findNearby(52.37, 4.90, 10);

      expect(chain.orderBy).toHaveBeenCalledWith('distance_km');
    });

    it('should return empty array when no stores nearby', async () => {
      const { mockDb } = createMockDb([]);
      const service = new StoreService(mockDb);

      const result = await service.findNearby(0, 0, 1);

      expect(result).toEqual([]);
    });
  });

  describe('getById', () => {
    it('should return a store by id', async () => {
      const store = { id: 's1', name: 'Albert Heijn Centrum', chain: 'ah', lat: 52.37, lng: 4.89 };
      const { mockDb, chain } = createMockDb(store);
      const service = new StoreService(mockDb);

      const result = await service.getById('s1');

      expect(mockDb).toHaveBeenCalledWith('stores');
      expect(chain.where).toHaveBeenCalledWith({ id: 's1' });
      expect(chain.first).toHaveBeenCalled();
    });

    it('should return undefined when store not found', async () => {
      const { mockDb, chain } = createMockDb([]);
      chain.first = jest.fn().mockReturnValue({
        ...chain,
        then: (resolve: any) => resolve(undefined),
      });
      const service = new StoreService(mockDb);

      const result = await service.getById('nonexistent');

      expect(result).toBeUndefined();
    });
  });

  describe('getByChain', () => {
    it('should filter stores by chain', async () => {
      const stores = [
        { id: 's1', name: 'Albert Heijn Centrum', chain: 'ah' },
        { id: 's2', name: 'Albert Heijn Zuid', chain: 'ah' },
      ];
      const { mockDb, chain } = createMockDb(stores);
      const service = new StoreService(mockDb);

      const result = await service.getByChain('ah');

      expect(mockDb).toHaveBeenCalledWith('stores');
      expect(chain.where).toHaveBeenCalledWith({ chain: 'ah' });
      expect(chain.orderBy).toHaveBeenCalledWith('name');
      expect(result).toEqual(stores);
    });

    it('should return empty array when no stores for chain', async () => {
      const { mockDb } = createMockDb([]);
      const service = new StoreService(mockDb);

      const result = await service.getByChain('nonexistent');

      expect(result).toEqual([]);
    });
  });
});
