import { ChannelSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

export default class Channel extends ChannelSchema {
  @belongsTo(() => User, { foreignKey: 'adminId' })
  declare admin: BelongsTo<typeof User>

  /** truthiness check on purpose: better-sqlite3 returns booleans as 0/1, PostgreSQL as true/false */
  get type(): 'private' | 'public' {
    return this.isPrivate ? 'private' : 'public'
  }

  /** admin has to be preloaded */
  present() {
    return {
      id: this.id,
      name: this.name,
      type: this.type,
      admin: this.admin?.nickname ?? null,
    }
  }
}
