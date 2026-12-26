import { sveltekit } from '@sveltejs/kit/vite'
import { fileURLToPath } from 'node:url'

export default {
  plugins: [sveltekit()],
  resolve: {
    // Use the compiled editor for 1.22.4, leaving CSS subpaths intact.
    alias: [
      {
        find: /^@jihua\/bytemd$/,
        replacement: fileURLToPath(import.meta.resolve('@jihua/bytemd')),
      },
    ],
  },
}
