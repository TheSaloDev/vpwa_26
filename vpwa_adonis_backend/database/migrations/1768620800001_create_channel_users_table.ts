import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Relation user <-> channel. One row per (channel, user) pair, its state says
 * what the relation is:
 *   member  - the user is a member of the channel
 *   invited - the user has a pending invitation (highlighted + pinned in the UI)
 *   banned  - the user was permanently kicked out of the channel
 */
export default class extends BaseSchema {
  protected tableName = 'channel_users'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('channel_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('channels')
        .onDelete('CASCADE')
      table
        .integer('user_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.string('state', 10).notNullable()
      // who sent the invitation (only for state = invited)
      table
        .integer('invited_by_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.unique(['channel_id', 'user_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
