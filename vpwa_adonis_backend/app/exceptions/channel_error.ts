import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * Error of a channel operation / command ("You are banned from #general", ...).
 * Rendered as { message } with the given HTTP status, the frontend shows the
 * message in the command line output.
 */
export default class ChannelError extends Exception {
  async handle(error: this, ctx: HttpContext) {
    ctx.response.status(error.status).send({ message: error.message })
  }
}

export const badRequest = (message: string) => new ChannelError(message, { status: 400 })
export const forbidden = (message: string) => new ChannelError(message, { status: 403 })
export const notFound = (message: string) => new ChannelError(message, { status: 404 })
export const conflict = (message: string) => new ChannelError(message, { status: 409 })
