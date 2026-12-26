# @jihua/bytemd-plugin-gfm

[![npm latest](https://img.shields.io/npm/v/@jihua/bytemd-plugin-gfm/latest.svg?label=latest)](https://npm.im/@jihua/bytemd-plugin-gfm)

ByteMD plugin to support GFM (autolink literals, strikethrough, tables, tasklists)

<!-- bytemd:usage:start -->

## Usage

```sh
npm install @jihua/bytemd@1 @jihua/bytemd-plugin-gfm@1
```

```js
import { Editor } from '@jihua/bytemd'
import gfm from '@jihua/bytemd-plugin-gfm'
import '@jihua/bytemd/dist/index.css'

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [gfm()] },
})

editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
```

<!-- bytemd:usage:end -->

## License

MIT
