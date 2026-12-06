import { defineConfig } from '@adonisjs/core/bodyparser'

/**
 * The client sends only JSON. Note: string fields are trimmed by default
 * (trimWhitespaces), so "anna " and "anna" are the same input.
 */
const bodyParserConfig = defineConfig({
  allowedMethods: ['POST', 'PUT', 'PATCH', 'DELETE'],
  json: {
    convertEmptyStringsToNull: true,
    types: ['application/json'],
  },
})

export default bodyParserConfig
