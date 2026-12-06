/*
|--------------------------------------------------------------------------
| Periodic jobs
|--------------------------------------------------------------------------
|
| A channel with no new message for more than 30 days ceases to exist
| (use case 2) - its name can then be used for a new channel. The check
| runs when the server starts and then every hour.
|
*/

import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import { deleteInactiveChannels } from '#services/channel_service'

const HOUR = 60 * 60 * 1000

async function cleanup() {
  try {
    const count = await deleteInactiveChannels()
    if (count) logger.info('deleted %d inactive channel(s)', count)
  } catch (error) {
    logger.error({ err: error }, 'inactive channels cleanup failed')
  }
}

app.ready(() => {
  cleanup()
  const timer = setInterval(cleanup, HOUR)
  app.terminating(() => clearInterval(timer))
})
