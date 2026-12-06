import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { defineConfig } from '@adonisjs/lucid'

const migrations = {
  /**
   * Sort migration files naturally by filename.
   */
  naturalSort: true,
  paths: ['database/migrations'],
}

/**
 * The model base classes in database/schema.ts are generated from the
 * migrations (AdonisJS v7 feature), see `node ace migration:run`.
 */
const schemaGeneration = {
  enabled: true,
  rulesPaths: ['./database/schema_rules.js'],
}

const dbConfig = defineConfig({
  /**
   * Default connection - PostgreSQL. Set DB_CONNECTION=sqlite in .env
   * to run the app without a database server (file tmp/db.sqlite3).
   */
  connection: env.get('DB_CONNECTION', 'pg'),

  connections: {
    pg: {
      client: 'pg',
      connection: {
        host: env.get('DB_HOST', '127.0.0.1'),
        port: env.get('DB_PORT', 5432),
        user: env.get('DB_USER', 'postgres'),
        password: env.get('DB_PASSWORD', ''),
        database: env.get('DB_DATABASE', 'slaxx'),
      },
      migrations,
      schemaGeneration,
    },

    sqlite: {
      client: 'better-sqlite3',
      connection: {
        filename: app.tmpPath('db.sqlite3'),
      },
      /**
       * Required by Knex for SQLite defaults.
       */
      useNullAsDefault: true,
      migrations,
      schemaGeneration,
    },
  },
})

export default dbConfig
