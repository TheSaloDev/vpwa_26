import env from '#start/env'
import { defineConfig, drivers } from '@adonisjs/core/encryption'

/** Required by the AdonisJS core; the key is APP_KEY from .env */
const encryptionConfig = defineConfig({
  default: 'gcm',
  list: {
    gcm: drivers.aes256gcm({ keys: [env.get('APP_KEY')], id: 'gcm' }),
  },
})

export default encryptionConfig

declare module '@adonisjs/core/types' {
  export interface EncryptorsList extends InferEncryptors<typeof encryptionConfig> {}
}
