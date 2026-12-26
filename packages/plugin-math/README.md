# @jihua/bytemd-plugin-math

[![npm latest](https://img.shields.io/npm/v/@jihua/bytemd-plugin-math/latest.svg?label=latest)](https://npm.im/@jihua/bytemd-plugin-math)

ByteMD plugin to support math formula

<!-- bytemd:usage:start -->

## Usage

```sh
npm install @jihua/bytemd@1 @jihua/bytemd-plugin-math@1 katex@0.16
```

```js
import { Editor } from '@jihua/bytemd'
import math from '@jihua/bytemd-plugin-math'
import '@jihua/bytemd/dist/index.css'
import 'katex/dist/katex.css'

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [math()] },
})

editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
```

<!-- bytemd:usage:end -->

## Rendering and failures

Start the host page with `<!DOCTYPE html>`. KaTeX requires standards mode to render inline and display math.

Expressions render in batches with an approximately 8ms work budget between browser task opportunities. A single expression can exceed that budget. Updates and unmounting cancel pending batches and ignore late work.

The plugin enables and catches KaTeX parse errors internally, overriding `katexOptions.throwOnError`. Invalid expressions, including unknown commands, retain their source and receive the Viewer's localized plugin error feedback; other expressions continue rendering. Module loading failures also preserve the source. Updates and unmounting ignore late results, and cleanup restores successful transformations to their original content.

The scheduler prefers native `scheduler.yield()` and falls back to a cancellable `setTimeout(0)`. Cleanup ignores stale work even when a native yield resumes later. This scheduling does not move synchronous Markdown parsing off the main thread; see the [performance baseline and follow-up plan](https://github.com/bigJiHua/bytemd/blob/main/audit/PERFORMANCE.md).

## License

MIT
