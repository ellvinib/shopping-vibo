import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('price_history', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('store_product_id').references('id').inTable('store_products').onDelete('CASCADE');
    table.decimal('price', 10, 2).notNullable();
    table.timestamp('recorded_at').defaultTo(knex.fn.now());

    table.index(['store_product_id', 'recorded_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('price_history');
}
