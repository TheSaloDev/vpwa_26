import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import User from '#models/user'
import Channel from '#models/channel'
import ChannelUser from '#models/channel_user'
import KickVote from '#models/kick_vote'
import Message from '#models/message'
import { NAME_REGEX } from '#validators/auth'
import { badRequest, conflict, forbidden, notFound } from '#exceptions/channel_error'
import { emitToUsers, reachableMemberIds } from '#services/socket'

/** number of kick votes from members that result in a permanent ban */
const KICK_LIMIT = 3
/** channel without a new message for more than INACTIVE_DAYS days ceases to exist */
const INACTIVE_DAYS = 30

/*
 * Business logic of channels and the command line commands (use cases 2 - 6).
 * Controllers only validate the input and call these functions. Every rule
 * is checked here on the server - the client only displays the result.
 */

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** channelName is unique case-insensitively ("General" == "general") */
export async function findChannel(name: string) {
  return Channel.query().whereRaw('LOWER(name) = ?', [name.toLowerCase()]).preload('admin').first()
}

async function findChannelOrFail(name: string) {
  const channel = await findChannel(name)
  if (!channel) throw notFound(`Channel #${name} does not exist`)
  return channel
}

async function findUserByNickname(nickname: string) {
  const nick = nickname.replace(/^@/, '')
  const user = await User.query().whereRaw('LOWER(nickname) = ?', [nick.toLowerCase()]).first()
  if (!user) throw notFound(`User "${nick}" does not exist`)
  return user
}

function relation(channel: Channel, userId: number) {
  return ChannelUser.query().where('channel_id', channel.id).where('user_id', userId).first()
}

/** Channel + check that the acting user is its member */
async function memberChannel(actor: User, name: string) {
  const channel = await findChannelOrFail(name)
  const rel = await relation(channel, actor.id)
  if (rel?.state !== 'member') throw forbidden(`You are not a member of #${channel.name}`)
  return channel
}

const isAdmin = (channel: Channel, user: User) => channel.adminId === user.id

/** Informational message in the channel ("Anna joined the channel") */
async function systemMessage(channel: Channel, content: string) {
  const message = await Message.create({ channelId: channel.id, userId: null, content })
  emitToUsers(await reachableMemberIds(channel.id), 'message:new', {
    channel: channel.name,
    message: message.present(),
  })
}

/** Tell the members that the member list changed (joined / left / kicked ...) */
async function membersChanged(channel: Channel) {
  emitToUsers(await reachableMemberIds(channel.id), 'channel:members', {
    channel: channel.name,
    members: await listMembersOf(channel),
  })
}

async function listMembersOf(channel: Channel) {
  const rels = await ChannelUser.query()
    .where('channel_id', channel.id)
    .where('state', 'member')
    .preload('user')
  return rels
    .map((r) => ({ ...r.user.serializePublic(), isAdmin: r.userId === channel.adminId }))
    .sort((a, b) => Number(b.isAdmin) - Number(a.isAdmin) || a.nickname.localeCompare(b.nickname))
}

/** Remove a channel together with everything that belongs to it */
async function deleteChannel(channel: Channel, reason: 'deleted' | 'inactive') {
  // everybody who has the channel in the list (members + invited) gets notified
  const rels = await ChannelUser.query()
    .where('channel_id', channel.id)
    .whereIn('state', ['member', 'invited'])
  const userIds = rels.map((r) => r.userId)

  await db.transaction(async (trx) => {
    await trx.from('messages').where('channel_id', channel.id).delete()
    await trx.from('kick_votes').where('channel_id', channel.id).delete()
    await trx.from('channel_users').where('channel_id', channel.id).delete()
    await trx.from('channels').where('id', channel.id).delete()
  })

  emitToUsers(userIds, 'channel:removed', { channel: channel.name, reason })
}

/** Permanent ban - the user loses the channel and cannot join again */
async function ban(channel: Channel, target: User, rel: ChannelUser, reason: string) {
  rel.state = 'banned'
  rel.invitedById = null
  await rel.save()
  await KickVote.query().where('channel_id', channel.id).where('target_id', target.id).delete()

  emitToUsers([target.id], 'channel:removed', { channel: channel.name, reason: 'banned' })
  await systemMessage(channel, reason)
  await membersChanged(channel)
}

async function countKickVotes(channel: Channel, target: User) {
  const [row] = await KickVote.query()
    .where('channel_id', channel.id)
    .where('target_id', target.id)
    .count('* as total')
  return Number(row.$extras.total)
}

/* ------------------------------------------------------------------ */
/* Use case 2 - list of channels                                       */
/* ------------------------------------------------------------------ */

export async function listForUser(user: User) {
  const rels = await ChannelUser.query()
    .where('user_id', user.id)
    .whereIn('state', ['member', 'invited'])
    .preload('channel', (q) => q.preload('admin'))
    .preload('invitedBy')

  const channels = rels
    .filter((r) => r.state === 'member')
    .sort((a, b) => b.channel.lastActivityAt.toMillis() - a.channel.lastActivityAt.toMillis())
    .map((r) => r.channel.present())

  const invitations = rels
    .filter((r) => r.state === 'invited')
    .map((r) => ({ ...r.channel.present(), invitedBy: r.invitedBy?.nickname ?? null }))

  return { channels, invitations }
}

/* ------------------------------------------------------------------ */
/* Use case 4 - /join channelName [private]                            */
/* ------------------------------------------------------------------ */

export async function join(actor: User, name: string, makePrivate = false) {
  if (!NAME_REGEX.test(name)) {
    throw badRequest('Channel name: 2-30 chars, letters, digits, - or _')
  }
  const channel = await findChannel(name)

  // channel does not exist -> it is created, the creator becomes its admin
  if (!channel) {
    const created = await db.transaction(async (trx) => {
      const ch = await Channel.create(
        { name, isPrivate: makePrivate, adminId: actor.id, lastActivityAt: DateTime.now() },
        { client: trx }
      )
      await ChannelUser.create(
        { channelId: ch.id, userId: actor.id, state: 'member' },
        { client: trx }
      )
      return ch
    })
    await created.load('admin')
    await systemMessage(
      created,
      `${actor.nickname} created the ${created.type} channel #${created.name}`
    )
    return {
      channel: created.present(),
      text: `Channel #${created.name} created (${created.type}). You are its admin.`,
    }
  }

  const rel = await relation(channel, actor.id)
  if (rel?.state === 'member') {
    return { channel: channel.present(), text: `You are already a member of #${channel.name}` }
  }
  if (rel?.state === 'banned') throw forbidden(`You are banned from #${channel.name}`)

  if (rel?.state !== 'invited') {
    if (channel.isPrivate) {
      throw forbidden(`#${channel.name} is private - you need an invitation from its admin`)
    }
    if (makePrivate) throw conflict(`Channel name #${channel.name} is already taken`)
  }

  // public channel, or a channel the user was invited to (= accepting the invitation)
  if (rel) {
    rel.state = 'member'
    rel.invitedById = null
    await rel.save()
  } else {
    await ChannelUser.create({ channelId: channel.id, userId: actor.id, state: 'member' })
  }
  await systemMessage(channel, `${actor.nickname} joined the channel`)
  await membersChanged(channel)
  return { channel: channel.present(), text: `You joined #${channel.name}` }
}

/** Invitation declined from the channel list */
export async function decline(actor: User, name: string) {
  const channel = await findChannelOrFail(name)
  const rel = await relation(channel, actor.id)
  if (rel?.state !== 'invited') throw badRequest(`You have no invitation to #${channel.name}`)
  await rel.delete()
  return { text: `Invitation to #${channel.name} declined` }
}

/* ------------------------------------------------------------------ */
/* Use case 4 - /invite nickName                                       */
/* ------------------------------------------------------------------ */

export async function invite(actor: User, name: string, nickname: string) {
  const channel = await memberChannel(actor, name)
  const target = await findUserByNickname(nickname)
  const rel = await relation(channel, target.id)

  if (rel?.state === 'member') {
    throw conflict(`${target.nickname} is already a member of #${channel.name}`)
  }
  // private channel - only the admin adds users
  if (channel.isPrivate && !isAdmin(channel, actor)) {
    throw forbidden('Only the admin can invite users to a private channel')
  }
  if (rel?.state === 'invited') throw conflict(`${target.nickname} is already invited`)

  if (rel?.state === 'banned') {
    // only the admin can "restore" access of a banned user
    if (!isAdmin(channel, actor)) {
      throw forbidden(
        `${target.nickname} is banned from #${channel.name} - only the admin can restore access`
      )
    }
    rel.state = 'invited'
    rel.invitedById = actor.id
    await rel.save()
    await systemMessage(
      channel,
      `${actor.nickname} restored access of ${target.nickname} (invited)`
    )
  } else {
    await ChannelUser.create({
      channelId: channel.id,
      userId: target.id,
      state: 'invited',
      invitedById: actor.id,
    })
    await systemMessage(channel, `${actor.nickname} invited ${target.nickname}`)
  }

  // the invitation appears highlighted at the top of the target's channel list
  if (target.status !== 'offline') {
    emitToUsers([target.id], 'channel:invited', {
      invitation: { ...channel.present(), invitedBy: actor.nickname },
    })
  }
  return { text: `${target.nickname} was invited to #${channel.name}` }
}

/* ------------------------------------------------------------------ */
/* Use case 4 - /revoke nickName (private channel, admin only)         */
/* ------------------------------------------------------------------ */

export async function revoke(actor: User, name: string, nickname: string) {
  const channel = await memberChannel(actor, name)
  if (!channel.isPrivate) {
    throw badRequest('/revoke works only in private channels (use /kick in public ones)')
  }
  if (!isAdmin(channel, actor)) {
    throw forbidden('Only the admin can remove users from a private channel')
  }

  const target = await findUserByNickname(nickname)
  if (target.id === actor.id) throw badRequest('You cannot revoke yourself - use /quit or /cancel')
  const rel = await relation(channel, target.id)
  if (!rel || rel.state === 'banned') {
    throw notFound(`${target.nickname} is not a member of #${channel.name}`)
  }

  await rel.delete()
  emitToUsers([target.id], 'channel:removed', { channel: channel.name, reason: 'revoked' })
  await systemMessage(channel, `${actor.nickname} removed ${target.nickname} from the channel`)
  await membersChanged(channel)
  return { text: `${target.nickname} was removed from #${channel.name}` }
}

/* ------------------------------------------------------------------ */
/* Use case 4 - /kick nickName                                         */
/* ------------------------------------------------------------------ */

export async function kick(actor: User, name: string, nickname: string) {
  const channel = await memberChannel(actor, name)
  const target = await findUserByNickname(nickname)
  const rel = await relation(channel, target.id)

  if (rel?.state !== 'member') {
    throw notFound(`${target.nickname} is not a member of #${channel.name}`)
  }
  if (target.id === actor.id) throw badRequest('You cannot kick yourself - use /cancel')
  if (isAdmin(channel, target)) throw forbidden('The admin cannot be kicked')

  // the admin bans immediately ("permanently", can be restored with /invite)
  if (isAdmin(channel, actor)) {
    await ban(channel, target, rel, `${target.nickname} was permanently banned by the admin`)
    return { text: `${target.nickname} was permanently banned from #${channel.name}` }
  }
  if (channel.isPrivate) throw forbidden('Only the admin can remove users from a private channel')

  // public channel - members vote, KICK_LIMIT votes = permanent ban
  const already = await KickVote.query()
    .where('channel_id', channel.id)
    .where('target_id', target.id)
    .where('voter_id', actor.id)
    .first()
  if (already) {
    const votes = await countKickVotes(channel, target)
    throw conflict(`You already voted to kick ${target.nickname} (${votes}/${KICK_LIMIT})`)
  }

  await KickVote.create({ channelId: channel.id, targetId: target.id, voterId: actor.id })
  const votes = await countKickVotes(channel, target)

  if (votes >= KICK_LIMIT) {
    await ban(
      channel,
      target,
      rel,
      `${target.nickname} was permanently banned (${KICK_LIMIT} kick votes)`
    )
    return { text: `${target.nickname} received ${KICK_LIMIT} votes and is permanently banned` }
  }
  await systemMessage(
    channel,
    `${actor.nickname} voted to kick ${target.nickname} (${votes}/${KICK_LIMIT})`
  )
  return { text: `Kick vote for ${target.nickname}: ${votes}/${KICK_LIMIT}` }
}

/* ------------------------------------------------------------------ */
/* Use case 4 - /quit (admin deletes the channel)                      */
/* ------------------------------------------------------------------ */

export async function quit(actor: User, name: string) {
  const channel = await memberChannel(actor, name)
  if (!isAdmin(channel, actor)) {
    throw forbidden('Only the admin can delete the channel - use /cancel to leave it')
  }
  await deleteChannel(channel, 'deleted')
  return { text: `Channel #${channel.name} was deleted` }
}

/* ------------------------------------------------------------------ */
/* Use case 5 - /cancel (leave; admin leaving = channel ceases to exist) */
/* ------------------------------------------------------------------ */

export async function cancel(actor: User, name: string) {
  const channel = await memberChannel(actor, name)
  if (isAdmin(channel, actor)) {
    await deleteChannel(channel, 'deleted')
    return { text: `You were the admin - channel #${channel.name} ceased to exist` }
  }
  await ChannelUser.query().where('channel_id', channel.id).where('user_id', actor.id).delete()
  await KickVote.query().where('channel_id', channel.id).where('voter_id', actor.id).delete()
  await systemMessage(channel, `${actor.nickname} left the channel`)
  await membersChanged(channel)
  return { text: `You left #${channel.name}` }
}

/* ------------------------------------------------------------------ */
/* Members (/list) and messages (use cases 3, 6, 7)                    */
/* ------------------------------------------------------------------ */

export async function members(actor: User, name: string) {
  const channel = await memberChannel(actor, name)
  return listMembersOf(channel)
}

/** Message history in pages from the newest one - for the infinite scroll */
export async function history(actor: User, name: string, before?: number, limit = 30) {
  const channel = await memberChannel(actor, name)
  const query = Message.query().where('channel_id', channel.id).preload('author')
  if (before) query.where('id', '<', before)
  const rows = await query.orderBy('id', 'desc').limit(limit + 1)

  return {
    messages: rows
      .slice(0, limit)
      .reverse()
      .map((m) => m.present()),
    hasMore: rows.length > limit,
  }
}

export async function sendMessage(actor: User, name: string, content: string) {
  const channel = await memberChannel(actor, name)
  if (actor.status === 'offline') {
    throw forbidden('You are offline - switch to online to send messages')
  }
  const message = await Message.create({ channelId: channel.id, userId: actor.id, content })
  message.$setRelated('author', actor)
  // new message = channel activity (inactive channels are deleted after 30 days)
  channel.lastActivityAt = DateTime.now()
  await channel.save()

  const payload = { channel: channel.name, message: message.present() }
  // to all members (and all tabs of the sender); the @nickname highlight is done by the client
  emitToUsers(await reachableMemberIds(channel.id), 'message:new', payload)
  return payload.message
}

/* ------------------------------------------------------------------ */
/* Use case 2 - inactive channels cease to exist                       */
/* ------------------------------------------------------------------ */

export async function deleteInactiveChannels() {
  // same format Lucid uses to store timestamps -> works with PostgreSQL and SQLite
  const limit = DateTime.utc().minus({ days: INACTIVE_DAYS }).toFormat('yyyy-MM-dd HH:mm:ss')
  const channels = await Channel.query().where('last_activity_at', '<', limit)
  for (const channel of channels) await deleteChannel(channel, 'inactive')
  return channels.length
}
