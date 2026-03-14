import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('normalized_products', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.string('name').notNullable();
    table.string('category').notNullable();
    table.jsonb('attributes').defaultTo('{}');
    table.enum('quality_tier', ['budget', 'standard', 'premium']).notNullable().defaultTo('standard');
    table.string('unit_of_measure').notNullable();
    table.timestamps(true, true);

    table.index(['category']);
    table.index(['name']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('normalized_products');
}
