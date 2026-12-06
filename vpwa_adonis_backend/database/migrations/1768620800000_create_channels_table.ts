import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'channels'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      // channelName is unique; after a channel is deleted the name is free again
      table.string('name', 30).notNullable().unique()
      table.boolean('is_private').notNullable().defaultTo(false)
      // the admin is the user who created the channel
      table
        .integer('admin_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      // time of the last message - channels inactive for more than 30 days are deleted
      table.timestamp('last_activity_at').notNullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
