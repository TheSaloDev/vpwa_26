import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import type { LucidModel } from '@adonisjs/lucid/types/model'
import { type AccessToken, DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'

/** use case 9 - also used by the validator of PATCH /auth/me */
export const USER_STATUSES = ['online', 'dnd', 'offline'] as const
export type UserStatus = (typeof USER_STATUSES)[number]

/**
 * Column definitions come from the generated database/schema.ts,
 * withAuthFinder adds User.verifyCredentials() and hashes the password on save.
 * The user can log in with the nickname or the email.
 */
export default class User extends compose(
  UserSchema,
  withAuthFinder(hash, { uids: ['email', 'nickname'], passwordColumnName: 'password' })
) {
  static accessTokens = DbAccessTokensProvider.forModel(User)
  declare currentAccessToken?: AccessToken

  /**
   * Case-insensitive login lookup (nickname/email uniqueness is also checked
   * case-insensitively at registration). The default mixin uses a plain
   * "=" comparison, which is case-sensitive in SQLite and PostgreSQL.
   */
  static findForAuth<T extends LucidModel>(this: T, uids: string[], value: string) {
    const query = this.query()
    uids.forEach((uid) => query.orWhereRaw(`LOWER(${uid}) = ?`, [value.toLowerCase()]))
    return query.limit(1).first()
  }

  /** Data about the logged-in user (sent only to the user themselves) */
  serializeSelf() {
    return {
      id: this.id,
      firstName: this.firstName,
      lastName: this.lastName,
      nickname: this.nickname,
      email: this.email,
      status: this.status as UserStatus,
      notifyMentionsOnly: Boolean(this.notifyMentionsOnly),
    }
  }

  /** Data other users can see */
  serializePublic() {
    return {
      nickname: this.nickname,
      status: this.status as UserStatus,
    }
  }
}
