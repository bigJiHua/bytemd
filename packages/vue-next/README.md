# @jihua/bytemd-vue-next

ByteMD v1 editor and viewer for Vue 3. Install the core styles and the Vue 3 wrapper in your application.

```sh
npm install @jihua/bytemd@1 @jihua/bytemd-vue-next@1
```

```js
import { Editor, Viewer } from '@jihua/bytemd-vue-next'
import '@jihua/bytemd/dist/index.css'
import '@jihua/bytemd/dist/markdown.css'
```

Version `1.22.6` declares `Editor` and `Viewer` as components. The earlier `1.22.5` declares them as types only; with `verbatimModuleSyntax`, import `{ AsyncEditor as Editor }` from `@jihua/bytemd-vue-next/async` for that release. The async wrapper loads the editor after mounting. [Vue 3 TypeScript example](https://github.com/bigJiHua/bytemd/tree/main/examples/vue3)

[Vue 3 JavaScript example with the optional GFM plugin](https://github.com/bigJiHua/bytemd#vue-3)
