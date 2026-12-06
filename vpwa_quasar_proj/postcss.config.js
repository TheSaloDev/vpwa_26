// adds vendor prefixes to the CSS (part of the Quasar project template)
import autoprefixer from 'autoprefixer'

export default {
  plugins: [autoprefixer({ overrideBrowserslist: ['baseline widely available'] })],
}
