# @jihua/bytemd-plugin-highlight-ssr

[![npm latest](https://img.shields.io/npm/v/@jihua/bytemd-plugin-highlight-ssr/latest.svg?label=latest)](https://npm.im/@jihua/bytemd-plugin-highlight-ssr)

ByteMD plugin to highlight code blocks (SSR compatible)

Use `@1` with ByteMD v1. On 2026-12-23, the `latest` tag for this plugin pointed to `2.1.0-beta.0`.

<!-- bytemd:usage:start -->

## Usage

```sh
npm install @jihua/bytemd@1 @jihua/bytemd-plugin-highlight-ssr@1 highlight.js@11
```

```js
import { Editor } from '@jihua/bytemd'
import highlight from '@jihua/bytemd-plugin-highlight-ssr'
import '@jihua/bytemd/dist/index.css'
import 'highlight.js/styles/default.css'

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [highlight()] },
})

editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
```

<!-- bytemd:usage:end -->

## License

MIT
