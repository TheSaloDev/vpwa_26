import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { defineConfig } from '@adonisjs/cors'

/**
 * The Quasar client runs on another origin (port 9000) than the API (3333).
 * Development allows every origin, production only those listed in CORS_ORIGIN.
 * https://docs.adonisjs.com/guides/security/cors
 */
const corsConfig = defineConfig({
  enabled: true,
  origin: app.inDev ? true : (env.get('CORS_ORIGIN') ?? '').split(',').filter(Boolean),
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  headers: true,
  exposeHeaders: [],
  credentials: true,
  maxAge: 90,
})

export default corsConfig
