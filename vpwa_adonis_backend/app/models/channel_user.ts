import { ChannelUserSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import Channel from '#models/channel'

export type ChannelUserState = 'member' | 'invited' | 'banned'

/** Pivot between users and channels, see the migration for the meaning of `state` */
export default class ChannelUser extends ChannelUserSchema {
  declare state: ChannelUserState

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'invitedById' })
  declare invitedBy: BelongsTo<typeof User>

  @belongsTo(() => Channel)
  declare channel: BelongsTo<typeof Channel>
}
