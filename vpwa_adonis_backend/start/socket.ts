/*
|--------------------------------------------------------------------------
| Socket.IO server
|--------------------------------------------------------------------------
|
| Real-time channel between the server and the clients. The Socket.IO
| server is attached to the same Node.js HTTP server that AdonisJS uses
| (port 3333), it is created once the HTTP server exists (app.ready).
|
| https://socket.io/docs/v4/server-initialization/
|
| Server -> client events:
|   message:new      { channel, message }      new message in my channel
|   channel:invited  { invitation }             I was invited to a channel
|   channel:removed  { channel, reason }        I lost a channel (kicked, deleted ...)
|   channel:members  { channel, members }       member list of my channel changed
|   user:status      { nickname, status }       a user changed their status
|   typing           { channel, nickname, text } somebody is typing (use case 11)
|
| Client -> server events:
|   typing           { channel, text }
|
*/

import app from '@adonisjs/core/services/app'
import server from '@adonisjs/core/services/server'
import { Secret } from '@adonisjs/core/helpers'
import { Server } from 'socket.io'
import User from '#models/user'
import ChannelUser from '#models/channel_user'
import { findChannel } from '#services/channel_service'
import { reachableMemberIds, emitToUsers, setIo, userRoom } from '#services/socket'

app.ready(() => {
  const nodeServer = server.getNodeServer()
  if (!nodeServer) return

  const io = new Server(nodeServer, {
    cors: { origin: true, credentials: true },
  })

  /**
   * Authentication - the client sends the same access token it uses for
   * the REST API: io(url, { auth: { token } })
   */
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token
      if (typeof token !== 'string') return next(new Error('Unauthorized'))
      const accessToken = await User.accessTokens.verify(new Secret(token))
      const user = accessToken ? await User.find(accessToken.tokenableId) : null
      if (!user) return next(new Error('Unauthorized'))
      socket.data.userId = user.id
      socket.data.nickname = user.nickname
      next()
    } catch {
      next(new Error('Unauthorized'))
    }
  })

  io.on('connection', (socket) => {
    const userId: number = socket.data.userId
    socket.join(userRoom(userId))

    // what the user is typing is relayed to the other members of the channel
    socket.on('typing', async (data: { channel?: string; text?: string }) => {
      if (typeof data?.channel !== 'string') return
      const channel = await findChannel(data.channel)
      if (!channel) return
      const rel = await ChannelUser.query()
        .where('channel_id', channel.id)
        .where('user_id', userId)
        .where('state', 'member')
        .first()
      if (!rel) return
      // an offline user does not take part in the communication (use case 9)
      const me = await User.find(userId)
      if (!me || me.status === 'offline') return

      const members = await reachableMemberIds(channel.id)
      const others = members.filter((id) => id !== userId)
      emitToUsers(others, 'typing', {
        channel: channel.name,
        nickname: socket.data.nickname,
        text: String(data.text ?? '').slice(0, 2000),
      })
    })
  })

  setIo(io)
  app.terminating(() => io.close())
})
