import type { Server } from 'socket.io'
import db from '@adonisjs/lucid/services/db'

/**
 * Holds the Socket.IO server (created in start/socket.ts) and helpers
 * for pushing real-time events to users.
 *
 * Every connected socket joins the room "user:<id>", so an event can be
 * delivered to all tabs/devices of a user.
 */
let io: Server | null = null

export function setIo(server: Server) {
  io = server
}

export const userRoom = (userId: number) => `user:${userId}`

export function emitToUsers(userIds: number[], event: string, payload: unknown) {
  if (!io || userIds.length === 0) return
  io.to(userIds.map(userRoom)).emit(event, payload)
}

/**
 * Ids of channel members that should receive real-time events.
 * Users with status "offline" do not receive anything (use case 9) - their
 * client reloads the channels after switching back to online.
 */
export async function reachableMemberIds(channelId: number): Promise<number[]> {
  const rows = await db
    .from('channel_users')
    .join('users', 'users.id', 'channel_users.user_id')
    .where('channel_users.channel_id', channelId)
    .where('channel_users.state', 'member')
    .whereNot('users.status', 'offline')
    .select('users.id')
  return rows.map((r) => r.id)
}

/** Users that share at least one channel with the given user (for status changes) */
export async function reachableContactIds(userId: number): Promise<number[]> {
  const rows = await db
    .from('channel_users as cu')
    .join('channel_users as mine', 'mine.channel_id', 'cu.channel_id')
    .join('users', 'users.id', 'cu.user_id')
    .where('mine.user_id', userId)
    .where('mine.state', 'member')
    .where('cu.state', 'member')
    .whereNot('users.status', 'offline')
    .distinct('users.id')
  return rows.map((r) => r.id)
}
