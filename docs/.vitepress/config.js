// @ts-check
import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'ByteMD',
  description: 'Hackable Markdown Editor and Viewer',
  themeConfig: {
    nav: [
      {
        text: 'Playground',
        link: '/playground/',
      },
      {
        text: 'GitHub',
        link: 'https://github.com/bigJiHua/bytemd',
      },
    ],
  },
})
