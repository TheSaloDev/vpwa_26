import type { HttpContext } from '@adonisjs/core/http'
import * as channels from '#services/channel_service'
import {
  historyValidator,
  joinValidator,
  messageValidator,
  nicknameValidator,
} from '#validators/channel'

/**
 * Channels, commands and messages (use cases 2 - 7, 10).
 * The command line on the client maps every command to one endpoint:
 *
 *   /join name [private] -> POST   /channels/join
 *   /invite nick         -> POST   /channels/:name/invite
 *   /revoke nick         -> POST   /channels/:name/revoke
 *   /kick nick           -> POST   /channels/:name/kick
 *   /quit                -> DELETE /channels/:name
 *   /cancel              -> POST   /channels/:name/cancel
 *   /list                -> GET    /channels/:name/members
 *   plain text           -> POST   /channels/:name/messages
 */
export default class ChannelsController {
  /** my channels + pending invitations */
  async index({ auth }: HttpContext) {
    return channels.listForUser(auth.getUserOrFail())
  }

  async join({ auth, request }: HttpContext) {
    const { name, private: isPrivate } = await request.validateUsing(joinValidator)
    return channels.join(auth.getUserOrFail(), name, isPrivate ?? false)
  }

  /** accepting an invitation = joining the channel */
  async accept({ auth, params }: HttpContext) {
    return channels.join(auth.getUserOrFail(), params.name)
  }

  async decline({ auth, params }: HttpContext) {
    return channels.decline(auth.getUserOrFail(), params.name)
  }

  async invite({ auth, params, request }: HttpContext) {
    const { nickname } = await request.validateUsing(nicknameValidator)
    return channels.invite(auth.getUserOrFail(), params.name, nickname)
  }

  async revoke({ auth, params, request }: HttpContext) {
    const { nickname } = await request.validateUsing(nicknameValidator)
    return channels.revoke(auth.getUserOrFail(), params.name, nickname)
  }

  async kick({ auth, params, request }: HttpContext) {
    const { nickname } = await request.validateUsing(nicknameValidator)
    return channels.kick(auth.getUserOrFail(), params.name, nickname)
  }

  async destroy({ auth, params }: HttpContext) {
    return channels.quit(auth.getUserOrFail(), params.name)
  }

  async cancel({ auth, params }: HttpContext) {
    return channels.cancel(auth.getUserOrFail(), params.name)
  }

  async members({ auth, params }: HttpContext) {
    return { members: await channels.members(auth.getUserOrFail(), params.name) }
  }

  async messages({ auth, params, request }: HttpContext) {
    const { before, limit } = await request.validateUsing(historyValidator, {
      data: request.qs(),
    })
    return channels.history(auth.getUserOrFail(), params.name, before, limit)
  }

  async sendMessage({ auth, params, request, response }: HttpContext) {
    const { content } = await request.validateUsing(messageValidator)
    const message = await channels.sendMessage(auth.getUserOrFail(), params.name, content)
    return response.created({ message })
  }
}
