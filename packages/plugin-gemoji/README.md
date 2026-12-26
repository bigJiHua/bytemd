# @jihua/bytemd-plugin-gemoji

[![npm latest](https://img.shields.io/npm/v/@jihua/bytemd-plugin-gemoji/latest.svg?label=latest)](https://npm.im/@jihua/bytemd-plugin-gemoji)

ByteMD plugin to support Gemoji shortcodes

<!-- bytemd:usage:start -->

## Usage

```sh
npm install @jihua/bytemd@1 @jihua/bytemd-plugin-gemoji@1
```

```js
import { Editor } from '@jihua/bytemd'
import gemoji from '@jihua/bytemd-plugin-gemoji'
import '@jihua/bytemd/dist/index.css'

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [gemoji()] },
})

editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
```

<!-- bytemd:usage:end -->

## License

MIT
