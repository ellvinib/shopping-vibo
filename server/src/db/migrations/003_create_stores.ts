import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('stores', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.enum('chain', ['colruyt', 'ah', 'delhaize', 'aldi', 'carrefour']).notNullable();
    table.string('name').notNullable();
    table.string('address').notNullable();
    table.string('postcode').notNullable();
    table.string('city').notNullable();
    table.decimal('lat', 10, 7).notNullable();
    table.decimal('lng', 10, 7).notNullable();
    table.jsonb('opening_hours').defaultTo('{}');
    table.timestamps(true, true);

    table.index(['chain']);
    table.index(['postcode']);
    table.index(['lat', 'lng']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('stores');
}
