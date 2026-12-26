# @jihua/bytemd-plugin-highlight

[![npm latest](https://img.shields.io/npm/v/@jihua/bytemd-plugin-highlight/latest.svg?label=latest)](https://npm.im/@jihua/bytemd-plugin-highlight)

ByteMD plugin to highlight code blocks

<!-- bytemd:usage:start -->

## Usage

```sh
npm install @jihua/bytemd@1 @jihua/bytemd-plugin-highlight@1 highlight.js@11
```

```js
import { Editor } from '@jihua/bytemd'
import highlight from '@jihua/bytemd-plugin-highlight'
import '@jihua/bytemd/dist/index.css'
import 'highlight.js/styles/default.css'

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [highlight()] },
})

editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
```

<!-- bytemd:usage:end -->

## Rendering and failures

Code blocks render in batches with an approximately 8ms work budget between browser task opportunities. A single highlight operation can exceed that budget. Updates and unmounting cancel pending batches; source restoration and localized plugin error feedback remain available. The shared library is used only after asynchronous initialization completes.

The scheduler prefers native `scheduler.yield()` and falls back to a cancellable `setTimeout(0)`. Cleanup ignores stale work even when a native yield resumes later. This scheduling does not move synchronous Markdown parsing off the main thread; see the [performance baseline and follow-up plan](https://github.com/bigJiHua/bytemd/blob/main/audit/PERFORMANCE.md).

## License

MIT
