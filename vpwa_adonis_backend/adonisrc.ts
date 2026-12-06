import { defineConfig } from '@adonisjs/core/app'

/**
 * AdonisJS application manifest: which packages (providers) are booted and which
 * files (preloads) run at start-up. Only what the Slaxx API uses is registered:
 * REST + token auth + database + CORS. Real-time events live in start/socket.ts.
 */
export default defineConfig({
  experimental: {},

  // ace commands (node ace migration:run, db:seed, ...)
  commands: [() => import('@adonisjs/core/commands'), () => import('@adonisjs/lucid/commands')],

  providers: [
    () => import('@adonisjs/core/providers/app_provider'),
    () => import('@adonisjs/core/providers/hash_provider'),
    { file: () => import('@adonisjs/core/providers/repl_provider'), environment: ['repl'] },
    () => import('@adonisjs/core/providers/vinejs_provider'),
    () => import('@adonisjs/lucid/database_provider'),
    () => import('@adonisjs/cors/cors_provider'),
    () => import('@adonisjs/auth/auth_provider'),
  ],

  preloads: [
    () => import('#start/routes'),
    () => import('#start/kernel'),
    // only when the HTTP server runs (not for ace commands like migration:run)
    { file: () => import('#start/socket'), environment: ['web'] },
    { file: () => import('#start/scheduler'), environment: ['web'] },
  ],

  metaFiles: [],
})
