import { Knex } from 'knex';

export class StoreService {
  constructor(private db: Knex) {}

  async findNearby(lat: number, lng: number, radiusKm: number) {
    const stores = await this.db('stores')
      .select('*')
      .select(
        this.db.raw(`
          (6371 * acos(
            cos(radians(?)) * cos(radians(lat)) *
            cos(radians(lng) - radians(?)) +
            sin(radians(?)) * sin(radians(lat))
          )) AS distance_km
        `, [lat, lng, lat])
      )
      .having('distance_km', '<=', radiusKm)
      .orderBy('distance_km');
    return stores;
  }

  async getById(id: string) {
    return this.db('stores').where({ id }).first();
  }

  async getByChain(chain: string) {
    return this.db('stores').where({ chain }).orderBy('name');
  }
}
