/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| REST API used by the Quasar client. Real-time events (new messages,
| invitations, ...) are pushed over Socket.IO, see start/socket.ts.
|
*/

import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'

const AuthController = () => import('#controllers/auth_controller')
const ChannelsController = () => import('#controllers/channels_controller')

router.get('/', () => ({ app: 'Slaxx API' }))

router
  .group(() => {
    // use case 1 - registration, login, logout
    router.post('auth/register', [AuthController, 'register'])
    router.post('auth/login', [AuthController, 'login'])

    router
      .group(() => {
        router.post('auth/logout', [AuthController, 'logout'])
        router.get('auth/me', [AuthController, 'me'])
        router.patch('auth/me', [AuthController, 'update'])

        // use cases 2 - 7, 10
        router.get('channels', [ChannelsController, 'index'])
        router.post('channels/join', [ChannelsController, 'join'])
        router.post('channels/:name/accept', [ChannelsController, 'accept'])
        router.post('channels/:name/decline', [ChannelsController, 'decline'])
        router.post('channels/:name/invite', [ChannelsController, 'invite'])
        router.post('channels/:name/revoke', [ChannelsController, 'revoke'])
        router.post('channels/:name/kick', [ChannelsController, 'kick'])
        router.post('channels/:name/cancel', [ChannelsController, 'cancel'])
        router.delete('channels/:name', [ChannelsController, 'destroy'])
        router.get('channels/:name/members', [ChannelsController, 'members'])
        router.get('channels/:name/messages', [ChannelsController, 'messages'])
        router.post('channels/:name/messages', [ChannelsController, 'sendMessage'])
      })
      .use(middleware.auth())
  })
  .prefix('/api')
