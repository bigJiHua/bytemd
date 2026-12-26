# @jihua/bytemd-plugin-frontmatter

[![npm latest](https://img.shields.io/npm/v/@jihua/bytemd-plugin-frontmatter/latest.svg?label=latest)](https://npm.im/@jihua/bytemd-plugin-frontmatter)

ByteMD plugin to parse frontmatter

<!-- bytemd:usage:start -->

## Usage

```sh
npm install @jihua/bytemd@1 @jihua/bytemd-plugin-frontmatter@1
```

```js
import { Editor } from '@jihua/bytemd'
import frontmatter from '@jihua/bytemd-plugin-frontmatter'
import '@jihua/bytemd/dist/index.css'

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [frontmatter()] },
})

editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
```

<!-- bytemd:usage:end -->

## License

MIT
