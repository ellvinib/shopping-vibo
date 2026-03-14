import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('shopping_lists', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('user_id').nullable().references('id').inTable('users').onDelete('CASCADE');
    table.string('session_token').nullable();
    table.string('name').defaultTo('Mijn lijstje');
    table.timestamps(true, true);

    table.index(['user_id']);
    table.index(['session_token']);
  });

  await knex.schema.createTable('shopping_list_items', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('shopping_list_id').references('id').inTable('shopping_lists').onDelete('CASCADE');
    table.uuid('normalized_product_id').references('id').inTable('normalized_products').onDelete('CASCADE');
    table.integer('quantity').defaultTo(1);
    table.integer('sort_order').defaultTo(0);
    table.timestamps(true, true);

    table.index(['shopping_list_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('shopping_list_items');
  await knex.schema.dropTableIfExists('shopping_lists');
}
