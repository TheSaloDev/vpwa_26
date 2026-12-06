import { MessageSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

export default class Message extends MessageSchema {
  /** the column is user_id; NULL for system messages */
  @belongsTo(() => User)
  declare author: BelongsTo<typeof User>

  /** author has to be preloaded; system messages have no author */
  present() {
    return {
      id: this.id,
      author: this.author?.nickname ?? null,
      content: this.content,
      system: this.userId === null,
      createdAt: this.createdAt.toISO(),
    }
  }
}
