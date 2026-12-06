import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('first_name', 100).notNullable()
      table.string('last_name', 100).notNullable()
      // nickName is unique (use case 1 + 4)
      table.string('nickname', 30).notNullable().unique()
      table.string('email', 254).notNullable().unique()
      table.string('password').notNullable()
      // online | dnd | offline (use case 9)
      table.string('status', 10).notNullable().defaultTo('online')
      // notifications only for messages addressed to me (use case 8)
      table.boolean('notify_mentions_only').notNullable().defaultTo(false)

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
