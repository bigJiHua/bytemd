# @jihua/bytemd-plugin-math-ssr

[![npm latest](https://img.shields.io/npm/v/@jihua/bytemd-plugin-math-ssr/latest.svg?label=latest)](https://npm.im/@jihua/bytemd-plugin-math-ssr)

ByteMD plugin to support math formula (SSR compatible)

<!-- bytemd:usage:start -->

## Usage

```sh
npm install @jihua/bytemd@1 @jihua/bytemd-plugin-math-ssr@1 katex@0.16
```

```js
import { Editor } from '@jihua/bytemd'
import math from '@jihua/bytemd-plugin-math-ssr'
import '@jihua/bytemd/dist/index.css'
import 'katex/dist/katex.css'

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [math()] },
})

editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
```

<!-- bytemd:usage:end -->

## License

MIT
