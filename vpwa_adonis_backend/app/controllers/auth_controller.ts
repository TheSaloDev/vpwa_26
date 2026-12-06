import User from '#models/user'
import { loginValidator, registerValidator, updateMeValidator } from '#validators/auth'
import { emitToUsers, reachableContactIds } from '#services/socket'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * Use case 1 - registration, login and logout.
 * Authentication uses opaque access tokens (@adonisjs/auth, tokens guard):
 * the client stores the token and sends it in the "Authorization: Bearer" header.
 */
export default class AuthController {
  async register({ request, response }: HttpContext) {
    const data = await request.validateUsing(registerValidator)
    // the password is hashed automatically (withAuthFinder mixin)
    const user = await User.create({ ...data, status: 'online', notifyMentionsOnly: false })
    const token = await User.accessTokens.create(user)

    return response.created({ user: user.serializeSelf(), token: token.value!.release() })
  }

  async login({ request }: HttpContext) {
    const { login, password } = await request.validateUsing(loginValidator)
    // finds the user by email or nickname and verifies the password hash,
    // throws E_INVALID_CREDENTIALS (400) otherwise
    const user = await User.verifyCredentials(login, password)
    const token = await User.accessTokens.create(user)

    return { user: user.serializeSelf(), token: token.value!.release() }
  }

  async logout({ auth }: HttpContext) {
    const user = auth.getUserOrFail()
    if (user.currentAccessToken) {
      await User.accessTokens.delete(user, user.currentAccessToken.identifier)
    }
    return { message: 'Logged out' }
  }

  async me({ auth }: HttpContext) {
    return { user: auth.getUserOrFail().serializeSelf() }
  }

  /** Status (online / DND / offline) and notification settings */
  async update({ auth, request }: HttpContext) {
    const user = auth.getUserOrFail()
    const { status, notifyMentionsOnly } = await request.validateUsing(updateMeValidator)

    const statusChanged = status !== undefined && status !== user.status
    if (status !== undefined) user.status = status
    if (notifyMentionsOnly !== undefined) user.notifyMentionsOnly = notifyMentionsOnly

    // going offline: tell the others before the user stops receiving events
    if (statusChanged && status === 'offline') await this.broadcastStatus(user)
    await user.save()
    if (statusChanged && status !== 'offline') await this.broadcastStatus(user)

    return { user: user.serializeSelf() }
  }

  /** The status is displayed to the other members of my channels */
  private async broadcastStatus(user: User) {
    const contacts = await reachableContactIds(user.id)
    const others = contacts.filter((id) => id !== user.id)
    emitToUsers(others, 'user:status', { nickname: user.nickname, status: user.status })
  }
}
