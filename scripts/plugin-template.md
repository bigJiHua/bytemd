# {{{packageName}}}

[![npm latest](https://img.shields.io/npm/v/{{{packageName}}}/latest.svg?label=latest)](https://npm.im/{{{packageName}}})

{{{desc}}}

<!-- bytemd:usage:start -->

## Usage

```sh
npm install {{{coreName}}}@1 {{{packageName}}}@1{{#style}} {{{dependency}}}{{/style}}
```

```js
import { Editor } from '{{{coreName}}}'
import {{importedName}} from '{{{packageName}}}'
import '{{{coreName}}}/dist/index.css'
{{#style}}
import '{{{path}}}'
{{/style}}

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [{{importedName}}()] },
})

editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
```

<!-- bytemd:usage:end -->

{{#options}}### Options

{{{options}}}
{{/options}}
{{#example}}## Example

{{{example}}}
{{/example}}
## License

MIT
