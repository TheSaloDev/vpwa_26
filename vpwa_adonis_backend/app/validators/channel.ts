import vine from '@vinejs/vine'

/** /join channelName [private] (also the "Create channel" dialog) */
export const joinValidator = vine.create({
  name: vine.string().trim(),
  private: vine.boolean().optional(),
})

/** /invite, /revoke, /kick nickName */
export const nicknameValidator = vine.create({
  nickname: vine.string().trim().minLength(1),
})

export const messageValidator = vine.create({
  content: vine.string().trim().minLength(1).maxLength(2000),
})

export const historyValidator = vine.create({
  before: vine.number().positive().optional(),
  limit: vine.number().range([1, 100]).optional(),
})
