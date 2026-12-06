import vine from '@vinejs/vine'
import { USER_STATUSES } from '#models/user'

/** nickName and channelName: 2-30 chars, letters, digits, - or _ */
export const NAME_REGEX = /^[a-zA-Z0-9_-]{2,30}$/

/**
 * Registration - a user has a first name, last name, nickName and email (use case 1).
 * nickName and email are unique (case insensitive).
 */
export const registerValidator = vine.create({
  firstName: vine.string().trim().minLength(1).maxLength(100),
  lastName: vine.string().trim().minLength(1).maxLength(100),
  nickname: vine
    .string()
    .trim()
    .regex(NAME_REGEX)
    .unique({ table: 'users', column: 'nickname', caseInsensitive: true }),
  email: vine
    .string()
    .trim()
    .email()
    .maxLength(254)
    .unique({ table: 'users', column: 'email', caseInsensitive: true }),
  // note: the AdonisJS bodyparser trims every string field (trimWhitespaces: true by default),
  // so leading/trailing spaces of the password are ignored at registration and at login alike
  password: vine.string().minLength(6).maxLength(64),
})

/** Login with the nickname or the email */
export const loginValidator = vine.create({
  login: vine.string().trim().minLength(1),
  password: vine.string(),
})

/** Profile settings - status (online/DND/offline) and notification preference */
export const updateMeValidator = vine.create({
  status: vine.enum(USER_STATUSES).optional(),
  notifyMentionsOnly: vine.boolean().optional(),
})
