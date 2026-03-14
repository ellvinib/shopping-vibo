import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('store_products', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('normalized_product_id').references('id').inTable('normalized_products').onDelete('CASCADE');
    table.enum('store_chain', ['colruyt', 'ah', 'delhaize', 'aldi', 'carrefour']).notNullable();
    table.string('store_product_name').notNullable();
    table.string('brand').nullable();
    table.decimal('price', 10, 2).notNullable();
    table.decimal('price_per_unit', 10, 4).nullable();
    table.decimal('promo_price', 10, 2).nullable();
    table.string('promo_description').nullable();
    table.string('image_url').nullable();
    table.string('product_url').nullable();
    table.boolean('in_stock').defaultTo(true);
    table.timestamp('last_scraped_at').defaultTo(knex.fn.now());
    table.string('ean_barcode').nullable();
    table.timestamps(true, true);

    table.index(['normalized_product_id']);
    table.index(['store_chain']);
    table.index(['ean_barcode']);
    table.unique(['store_chain', 'product_url']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('store_products');
}
