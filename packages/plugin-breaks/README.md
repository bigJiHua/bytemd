# @jihua/bytemd-plugin-breaks

[![npm latest](https://img.shields.io/npm/v/@jihua/bytemd-plugin-breaks/latest.svg?label=latest)](https://npm.im/@jihua/bytemd-plugin-breaks)

ByteMD plugin to support breaks

<!-- bytemd:usage:start -->

## Usage

```sh
npm install @jihua/bytemd@1 @jihua/bytemd-plugin-breaks@1
```

```js
import { Editor } from '@jihua/bytemd'
import breaks from '@jihua/bytemd-plugin-breaks'
import '@jihua/bytemd/dist/index.css'

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [breaks()] },
})

editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
```

<!-- bytemd:usage:end -->

## License

MIT
