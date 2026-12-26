<!-- Generated from scripts/readme-template.md by pnpm generate. -->

# ByteMD

> Fork of [pd4d10/bytemd](https://github.com/pd4d10/bytemd), maintained by [bigJiHua](https://github.com/bigJiHua) with custom modifications. 基于 ByteMD v1 定制开发。

This repository maintains the ByteMD v1 editor and viewer under the **@jihua** npm scope. For the upstream project’s v2 work, see [HashMD](https://github.com/pd4d10/hashmd).

## Installation

For the core editor alone, run `npm install @jihua/bytemd@1`. To try the examples below, choose one command for your framework. Each includes the core package for styles and the optional GitHub Flavored Markdown (GFM) plugin.

| Framework | Install for the examples | npm latest |
| --- | --- | --- |
| [JavaScript / Svelte](https://github.com/bigJiHua/bytemd/tree/main/packages/bytemd) | `npm install @jihua/bytemd@1 @jihua/bytemd-plugin-gfm@1` | [![npm](https://img.shields.io/npm/v/@jihua/bytemd/latest.svg?label=)](https://npm.im/@jihua/bytemd) |
| [React](https://github.com/bigJiHua/bytemd/tree/main/packages/react) | `npm install @jihua/bytemd@1 @jihua/bytemd-react@1 @jihua/bytemd-plugin-gfm@1` | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-react/latest.svg?label=)](https://npm.im/@jihua/bytemd-react) |
| [Vue 2](https://github.com/bigJiHua/bytemd/tree/main/packages/vue) | `npm install @jihua/bytemd@1 @jihua/bytemd-vue@1 @jihua/bytemd-plugin-gfm@1` | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-vue/latest.svg?label=)](https://npm.im/@jihua/bytemd-vue) |
| [Vue 3](https://github.com/bigJiHua/bytemd/tree/main/packages/vue-next) | `npm install @jihua/bytemd@1 @jihua/bytemd-vue-next@1 @jihua/bytemd-plugin-gfm@1` | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-vue-next/latest.svg?label=)](https://npm.im/@jihua/bytemd-vue-next) |

### Versions and npm tags

The core, wrappers and plugins have independent versions. The `1.22.6` release publishes the core together with the React, Vue 2 and Vue 3 wrappers, and each wrapper resolves its internal `bytemd` dependency to `npm:@jihua/bytemd@1.22.6`. Earlier releases: `1.22.4` was the previous core and `1.22.5` updated only the wrappers. On 2026-12-23 the `beta` tag pointed to `2.1.0`. Source changes on `main` can precede the next npm release.

Use `@1` to stay on the v1 line. Tags can change independently for each package. Check a package’s current tags with `npm view @jihua/bytemd dist-tags`.

### Legacy browsers

The published packages ship ESM and CommonJS. To support older browsers, transpile the package with your bundler and add the polyfills your target browsers require.

## Usage

`Editor` edits Markdown and emits changes. `Viewer` displays the rendered document. Load the editor styles once in your application entry point. The second import provides the optional Markdown theme.

```js
import '@jihua/bytemd/dist/index.css'
import '@jihua/bytemd/dist/markdown.css'
```

### Vanilla JS

```js
import { Editor } from '@jihua/bytemd'
import gfm from '@jihua/bytemd-plugin-gfm'

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [gfm()] },
})

editor.$on('change', (event) => {
  editor.$set({ value: event.detail.value })
})
```

### React

```jsx
import React, { useState } from 'react'
import { Editor } from '@jihua/bytemd-react'
import gfm from '@jihua/bytemd-plugin-gfm'

const plugins = [gfm()]

export default function App() {
  const [value, setValue] = useState('')
  return <Editor value={value} plugins={plugins} onChange={setValue} />
}
```

### Vue 3

The example uses JavaScript. `@jihua/bytemd-vue-next@1.22.6` and later declare `Editor` and `Viewer` as components. The earlier `1.22.5` release declares them as types only; with `verbatimModuleSyntax`, use `import { AsyncEditor as Editor } from '@jihua/bytemd-vue-next/async'` for that release. The async wrapper loads the editor after mounting. [Vue 3 TypeScript example](https://github.com/bigJiHua/bytemd/tree/main/examples/vue3)

```vue
<script setup>
import { ref } from 'vue'
import { Editor } from '@jihua/bytemd-vue-next'
import gfm from '@jihua/bytemd-plugin-gfm'

const value = ref('')
const plugins = [gfm()]
</script>

<template>
  <Editor :value="value" :plugins="plugins" @change="value = $event" />
</template>
```

### Vue 2

```vue
<template>
  <Editor :value="value" :plugins="plugins" @change="value = $event" />
</template>

<script>
import { Editor } from '@jihua/bytemd-vue'
import gfm from '@jihua/bytemd-plugin-gfm'

export default {
  components: { Editor },
  data() {
    return { value: '', plugins: [gfm()] }
  },
}
</script>
```

### Svelte

The Svelte sources in `@jihua/bytemd@1.22.6` and later compile under Svelte 5. The earlier `1.22.4` release contains a TypeScript assertion in `svelte/help.svelte` that fails to compile; for that release use the compiled ESM editor. In a Vite project on Node 20.6+, add this exact-match alias to `vite.config.mjs` so CSS and other subpaths still resolve through package exports. The example was tested with Svelte 5.63.0, Vite 5.4.21 and `@sveltejs/vite-plugin-svelte` 4.0.4.

```js
import { fileURLToPath } from 'node:url'
import { svelte } from '@sveltejs/vite-plugin-svelte'

export default {
  plugins: [svelte()],
  resolve: {
    alias: [
      {
        find: /^@jihua\/bytemd$/,
        replacement: fileURLToPath(import.meta.resolve('@jihua/bytemd')),
      },
    ],
  },
}
```

Mount the editor in a Svelte component and destroy it on unmount.

```svelte
<script>
  import { onMount } from 'svelte'
  import { Editor } from '@jihua/bytemd'
  import gfm from '@jihua/bytemd-plugin-gfm'

  /** @type {HTMLDivElement} */
  let target
  onMount(() => {
    const editor = new Editor({ target, props: { value: '', plugins: [gfm()] } })
    editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
    return () => editor.$destroy()
  })
</script>

<div bind:this={target}></div>
```

`1.22.6` and later include the template fix and support native `<Editor>` and `<Viewer>` components through the Svelte export condition. See the [package verification report](https://github.com/bigJiHua/bytemd/blob/main/audit/UPGRADE_FIX_20261104.md).

## Features

- Use the editor and viewer from JavaScript, Svelte, React, Vue 2 or Vue 3.
- Extend Markdown with syntax highlighting, math, Mermaid diagrams or a [custom plugin](#authoring-a-plugin).
- The default Markdown pipeline sanitizes HTML before running trusted rehype plugins. The synchronous viewer also supports server-side rendering.

### Size and performance

The npm unpacked size counts all archive entries, including CommonJS and ESM builds, optional entry points, Svelte sources, themes, CSS and types. A browser build includes the code and styles selected by the application.

| Published core | npm unpacked bytes | npm files | Minified JS (gzip) | Minified CSS (gzip) | Combined gzip |
| --- | ---: | ---: | ---: | ---: | ---: |
| `bytemd@1.22.0` | 3,176,737 | 49 | 609,005 (187,940) | 14,250 (3,512) | 191,452 |
| `@jihua/bytemd@1.22.4` | 4,503,853 | 115 | 681,528 (217,984) | 27,165 (5,718) | 223,702 |
| `@jihua/bytemd@1.22.6` | 4,583,544 | 141 | 686,791 (219,894) | 27,262 (5,753) | 225,647 |

Against upstream, the `1.22.4` fork build is 32,250 gzip bytes (+16.8%) larger and `1.22.6` adds another 1,945 (+0.87%). All builds used a vanilla JS `Editor` with change handling and `dist/index.css`, without plugins or optional themes. On 2026-12-26, Node 24.22.2 and npm 11.19.1 ran the comparison with Vite 5.4.21. Vite bundled dependencies and minified for ES2020. Sizes are in bytes, with gzip level 9 applied to each asset separately.

To reproduce the comparison, install the workspace dependencies with `pnpm install --frozen-lockfile` and run `node audit/compare-npm-bundles.mjs` from the repository root. The script installs each published version separately and saves the resolved lockfiles, bundles and `sizes.json` in the printed directory. Dependency resolution and entry choices can change the result. [Comparison script](https://github.com/bigJiHua/bytemd/blob/main/audit/compare-npm-bundles.mjs)

By default the preview parses the entire document synchronously. Debouncing limits how often it runs. An optional Worker can move parsing off the main thread, while large DOM updates, layout and CodeMirror 5 editing can still delay input. [Large-document measurements](https://github.com/bigJiHua/bytemd/blob/main/audit/LARGE_DOCUMENT.md)

## Options

### Viewer

| Key | Type | Description |
| --- | --- | --- |
| `value` | `string` (required) | Markdown text |
| `plugins` | `BytemdPlugin[]` | ByteMD plugin list |
| `sanitize` | `(schema: Schema) => Schema` | Sanitize strategy |
| `remarkRehype` | [documentation](https://github.com/remarkjs/remark-rehype#options) | remark-rehype config options |
| `locale` | `Partial<BytemdLocale>` | Viewer copy, pending and render-error feedback strings |
| `renderer` | `BytemdRenderer` | Optional asynchronous renderer; defaults to synchronous rendering |

Svelte, React, Vue 2 and Vue 3 Viewers all add a copy button and language label to code blocks after mounting and after content updates. This uses the shared `addCopyButtons` and `copyCodeFromButton` helpers exported by `@jihua/bytemd`; plugins are optional. Import `@jihua/bytemd/dist/markdown.css` for the button and code header styles.

Viewer accepts `locale` for `copy`, `copySuccess`, `copyFailed` and `renderError` feedback. Failed renders clear the old preview and plugin effects, show an alert, and recover on the next successful render. Copy permission or fallback failures show failure feedback instead of claiming success. Vue 2/3 Editors destroy the core instance on unmount and reset removed optional props.

Built-in inline style ranges are limited to 64 nested ranges and 10,000 generated nodes per inline parent. Exceeding that budget preserves the original inline Markdown nodes and literal markers. Before built-in transforms, Markdown ASTs exceeding depth 128 or 100,000 nodes degrade to literal document text. These checks protect recursive transforms; they do not bound initial parsing time, HTML parsing or trusted plugin execution. `maxLength` remains a warning; hosts accepting large/external documents must use separate input and execution budgets.

`previewDebounce` updates rebuild and cancel the old scheduler; editor unmount cancels pending preview/refresh tasks and layout subscriptions. Async editor actions can check `context.isDestroyed()` before editing. The mediumZoom plugin shares one underlying controller per document and keeps each Viewer's image membership, options, UI and cleanup separate; a page has at most one open zoomed image.

Editor scroll sync matches surviving preview blocks by source identity, including blocks nested inside DOM plugin wrappers. Geometry is cached until content, image load/error, accordion toggle, font loading, observed dimensions or DOM mutations invalidate it. Sync pauses while the editor leads its debounced preview; unusable geometry, duplicate/reordered identities or a preview without surviving source blocks safely disable mapping. The table of contents uses these same source identities, honors CSS scroll margins/padding, ignores plugin-inserted nested headings and clears after render failure.

DOM plugins replacing an Editor preview block should copy its `data-bytemd-block` attribute to the replacement, as Mermaid does. Wrapping and removing blocks need no special handling. Do not duplicate or manufacture these identifiers; they are internal to each render. Standalone Viewers and `getProcessor()` HTML do not include this metadata. This improves mapping reliability and avoids repeated geometry reads while scrolling; whole-document parsing and long-document performance remain separate optimization work.

Svelte, React, Vue 2 and Vue 3 Viewers share DOM plugin error feedback. Plugins can call `reportError(error, { plugin, element })` from their `viewerEffect` context; the Viewer inserts a local alert using `locale.pluginError` and emits a bubbling `bytemd-plugin-error` DOM event. Its detail contains `{ error, plugin, element, file }`; raw diagnostics are available to the host and are not inserted into the alert. Reports from a previous render or an unmounted Viewer are ignored, and feedback is removed on update/cleanup. Synchronous effect failures are isolated so remaining plugins still run. Custom plugins must restore their own partial changes and catch asynchronous failures before reporting them; returning a Promise from `viewerEffect` is not supported.

Mermaid serializes each configuration with its awaited render across this plugin module's Viewers, preserves source on failure, uses unique diagram IDs and cleans up staging/replacement nodes. Its automatic page scan and built-in error diagram are disabled. KaTeX enables and catches parse errors internally (including unknown commands), overriding `katexOptions.throwOnError` so invalid expressions retain their source and receive feedback. KaTeX and highlight preserve source on local failure and continue processing other blocks; highlight waits for its shared asynchronous initialization before using the library. Successful math/highlight transformations restore source during cleanup so locale changes can safely restart effects. A failed library load is not retained in the plugin's loader cache, but network recovery/retry policy remains the browser's responsibility. Direct host calls to Mermaid's global `initialize`/`render` need their own coordination with plugin rendering.

The browser plugins `@jihua/bytemd-plugin-math` and `@jihua/bytemd-plugin-highlight` yield between batches after approximately 8 ms of work, using `scheduler.yield()` where available and a cancellable timer fallback elsewhere. Updates and unmounting stop pending work. A native yield may still resume, but its stale nodes are ignored. One expression or code block can exceed the soft budget. The SSR plugins run synchronously in the rehype pipeline. Whole-document parsing and AST/HTML conversion can still block the main thread. [Performance baseline and Worker plan](https://github.com/bigJiHua/bytemd/blob/main/audit/PERFORMANCE.md)

Rehype plugins run after sanitization and must be trusted, as must custom sanitizer strategies.

#### Optional Worker rendering

All four framework Editors and Viewers accept `renderer`. Use `createWorkerRenderer` with a host-created module Worker that calls `installWorkerRenderer` from `@jihua/bytemd/worker`. The pure `@jihua/bytemd/processor` entry exports `getProcessor` and `renderMarkdown` without UI/CSS imports. Default rendering stays synchronous; opt-in async SSR shows pending and starts after mounting.

Parser functions cannot be transferred: unknown remark/rehype/sanitize/handlers callbacks keep the synchronous compatibility path. Register known parser configurations inside the Worker and map every callback, order and option explicitly; DOM effects stay on the main thread. New requests abort old ones, ignore late results and clear stale preview/TOC state. A shared renderer belongs to the host, which calls `destroy()` when all consumers are finished. Default queue strategy preserves an active parse; restart strategy terminates it and pays startup costs. Startup/active timeout defaults to 60 seconds.

Vite 4 module Workers need `resolve.conditions: ['worker']` for the DOM-free entity decoder and `worker.format: 'es'` for code splitting. Worker URL and CSP remain host configuration. See [runnable examples, lifecycle contracts and measured results](https://github.com/bigJiHua/bytemd/blob/main/audit/WORKER.md). Worker reduces main-thread parsing blockage; large DOM insertion/layout and CodeMirror work can still stall input.

### Editor

`Editor` component also accepts the options of `Viewer` for preview. Besides that, there are some other options:

| Key | Type | Description |
| --- | --- | --- |
| `documentId` | `string` or `number` | Optional stable key for the open document. Change it together with `value` when reusing an Editor, even for two empty or identical documents. A changed key clears undo history and pending file tasks. See [Switching documents](#switching-documents). |
| `mode` | `split`, `tab`, `auto` | Editor display mode, default: `auto` |
| `previewDebounce` | `number` | Debounce time (ms) for preview, default: `300` |
| `layoutContainment` | `boolean` | Opt-in intrinsic-size isolation for fixed-height editors, default: `false`. Reduces typing-related layout beside large previews. Keep disabled for content-sized or expanding print layouts. |
| `placeholder` | `string` | Editor placeholder |
| `editorConfig` | [documentation](https://codemirror.net/doc/manual.html#config) | CodeMirror 5 config. Changing `readOnly` to `true` or `'nocursor'` blocks editing actions and uploads, not host updates or preview navigation. |
| `locale` |  | i18n locale. Import a locale such as `@jihua/bytemd/locales/zh_Hans.json`. The default is `en.json` |
| `uploadImages` | `function` | Upload pasted, dropped or selected images. Keep the callback stable while uploading. Without it the image command inserts Markdown. |
| `overridePreview` | `(el, props) => void` | Replace built-in preview rendering; forwarded by all Editor wrappers |
| `maxLength` | `number` | Warning threshold for `value.length` (UTF-16 code units), default: `Infinity`. Shows an over-limit indicator; input and pasted text are accepted without truncation. |

The editor emits the complete Markdown through `change`. The host must update `value` to keep the editor and preview in sync, and validate the length before saving if a hard limit is required. Preview rendering is debounced by `previewDebounce` (300 ms by default).

#### Switching documents

The `documentId` prop and the protections described here ship in the `1.22.6` core and wrappers. The earlier `1.22.4` core and `1.22.5` wrappers do not have them; on those releases, remount the Editor for each document. Use a matching core and wrapper version.

Echo `change` back immediately and unchanged to preserve undo history and pending uploads. To switch documents, update `documentId` and `value` together. A changed key or a `value` different from the editor's current text clears undo and redo, and discards outstanding file selections, reads and uploads. Use these props rather than mutating the underlying CodeMirror document to switch documents.

For example, when opening another document in the same JavaScript Editor, call `editor.$set({ documentId: next.id, value: next.markdown })` even if both documents are empty. The Editor cannot identify stale values supplied by the host: check the document ID and revision before applying a delayed load, save response or deferred state update.

Read-only mode and destruction also discard pending file operations. Replacing or removing `uploadImages` discards pending image selections and uploads, so keep its identity stable while an upload may be in flight: declare it outside the render (`useCallback` in React, a named function in Vue `setup`). React and Vue recreate an inline arrow function on every render, which drops an upload that has not finished. This does not cancel the host's network requests.

Within a document, file reads and image uploads can run concurrently. Results wait for active IME composition to finish and are inserted in completion order. Undo removes one insertion at a time without removing the text just typed.

A wrapper that batches state updates can pass `waitForFileCommit` to the imperative `Editor` constructor. The editor awaits it before writing a file result, so props updated in the same turn apply first. The React wrapper does this; applications that use a framework wrapper do not need it.

### Style customization

#### Editor

The default height of ByteMD Editor is `300px`. It could be overridden by CSS:

```css
.bytemd {
  height: calc(100vh - 200px);
}
```

The other styles could also be overridden, see [the default style](https://github.com/bigJiHua/bytemd/blob/main/packages/bytemd/src/index.scss).

#### Viewer

A standard Markdown theme is shipped as an optional stylesheet: `@jihua/bytemd/dist/markdown.css`. It covers the core Markdown syntax plus the built-in callout, accordion, pinyin and timeline syntaxes, and exposes `--md-*` CSS variables for host-level color and spacing overrides. Import it after `@jihua/bytemd/dist/index.css`:

```js
import '@jihua/bytemd/dist/index.css'
import '@jihua/bytemd/dist/markdown.css'
```

Only need the fork-proprietary blocks (callout, accordion, pinyin, timeline, text divider, code tools, plugin-error notice) while base typography comes from a third-party theme? Import `@jihua/bytemd/dist/custom-blocks.css` instead of `markdown.css` — those classes are fork-specific, so the layer cannot conflict with any base typography theme. `@jihua/bytemd/dist/index.bundle.css` (index.css + markdown.css) is the one-import convenience for hosts that want the default look.

You can still use third-party Markdown themes instead, for example [juejin-markdown-themes](https://github.com/xitu/juejin-markdown-themes) and [github-markdown-css](https://github.com/sindresorhus/github-markdown-css) — pair them with `custom-blocks.css` for the fork-proprietary blocks.

### Official themes

The theme presets are available under `@jihua/bytemd/themes/`: `daylight` (日光), `verdant` (苍翠), `azure` (湛蓝), `sunset` (暮橙), `violet` (雾紫), `rose` (蔷薇) and the standalone dark `ink` (玄墨). Unlike per-theme hardcoded stylesheets, each file only overrides the chromatic identity (neutrals + accent, ~17 tokens) — structure, typography and the callout/timeline/accordion styles all come from `markdown.css`, so semantic colors stay constant across the family and every theme inherits future structure upgrades automatically. Light themes fall back to the dark token block automatically inside `.dark` / `[data-theme=dark]` containers.

```js
import '@jihua/bytemd/dist/markdown.css'
import '@jihua/bytemd/themes/verdant.min.css' // any manifest id; load after markdown.css
```

For instant switching without swapping `<link>` elements, import `@jihua/bytemd/themes/all.css` once and toggle `data-bytemd-theme='<id>'` on the `.markdown-body` element. `@jihua/bytemd/themes/manifest.json` lists every id with its label for switcher UIs; hosts may still override any `--md-*` token on top of a preset.

## Extended Markdown syntax

In addition to standard Markdown and the optional plugins, this fork includes eight built-in syntaxes. All of them are also exposed as toolbar actions and Help cheatsheets.

### Callout

```md
> [warning] 警告内容
```

Supported types: `default`, `success`, `warning`, `info`, `danger` (English and Chinese aliases).

### Accordion

```md
+++ 默认收起
内容
++- 默认展开
内容
++ 默认收起
内容
+++
```

The opening `+++ title` also creates the first item; end the group with a standalone `+++`.

### Pinyin

```md
{拼 音|Ping Yin}
```

Each syllable is capped at 5 characters (for example `zhang`) so the annotation cannot overflow the base text.

### Timeline

```md
::: timeline 时间线 :: [done] 2024-01-15 项目立项 完成需求评审 :: [doing] 2024-03-20 Alpha 版本 正在联调 :: [todo] 2024-06-01 正式上线 :: [error] 2024-07-01 严重回滚事件 :: [milestone] 2024-08-01 用户破万 :::
```

Supported statuses: `done`, `doing`, `todo`, `error`, `milestone`. Entries can also be separated by blank lines.

### Font size

```md
[size=24]这一行按 24px 渲染[/size]

局部放大：[size=32]重点内容[/size] 其余保持默认。
```

Sizes are integers from 8 to 96. The range keeps emphasis, links, inline code and other inline nodes intact, and is rendered as a span with an inline `font-size`, so it survives sanitization and HTML export. Use the **Font size** dropdown in the toolbar to wrap the selection, or the current line when nothing is selected. A range cannot span blank lines or separate block nodes yet.

### Colors

```md
[color=#e03131]红色文字[/color]

[bg=#fff3bf]黄色背景[/bg]
```

Both accept 3, 6 or 8 digit hex values. Use the **Font color** and **Background color** dropdowns in the toolbar to wrap the selection or the current line. Color ranges can be nested with font size and with each other.

### Text divider

```md
---居中文字---
```

A single line of the form `---text---` renders a horizontal rule with the label centered between two lines. The label keeps inline Markdown (emphasis, links, code), inline style ranges and images. Images are capped to an icon-sized box (`max-height: 2em`, `max-width: 8em`) so a divider like `---![icon](./icon.svg)---` stays compact. Divider images are excluded from click-to-zoom; normal Markdown images keep their zoom behavior. A plain `---` stays a normal horizontal rule; empty or multi-line ranges are left untouched.

## Plugin System

ByteMD provides a powerful plugin system for customization. There are several official plugins to support features such as code syntax highlight, math equation and Mermaid flowcharts.

If you have more customized needs, you could also write your own plugin to support them.

### Official Plugins

Use the v1 line for these examples. For instance, install `@jihua/bytemd-plugin-highlight-ssr@1` for server-side highlighting. Its `latest` tag pointed to `2.1.0-beta.0` on 2026-12-23.

<!-- bytemd:plugins:start -->

| Package | npm latest | Description |
| --- | --- | --- |
| [@jihua/bytemd-plugin-breaks](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-breaks) | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-plugin-breaks/latest.svg?label=)](https://npm.im/@jihua/bytemd-plugin-breaks) | Support breaks |
| [@jihua/bytemd-plugin-frontmatter](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-frontmatter) | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-plugin-frontmatter/latest.svg?label=)](https://npm.im/@jihua/bytemd-plugin-frontmatter) | Parse frontmatter |
| [@jihua/bytemd-plugin-gemoji](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-gemoji) | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-plugin-gemoji/latest.svg?label=)](https://npm.im/@jihua/bytemd-plugin-gemoji) | Support Gemoji shortcodes |
| [@jihua/bytemd-plugin-gfm](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-gfm) | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-plugin-gfm/latest.svg?label=)](https://npm.im/@jihua/bytemd-plugin-gfm) | Support GFM (autolink literals, strikethrough, tables, tasklists) |
| [@jihua/bytemd-plugin-highlight](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-highlight) | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-plugin-highlight/latest.svg?label=)](https://npm.im/@jihua/bytemd-plugin-highlight) | Highlight code blocks |
| [@jihua/bytemd-plugin-highlight-ssr](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-highlight-ssr) | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-plugin-highlight-ssr/latest.svg?label=)](https://npm.im/@jihua/bytemd-plugin-highlight-ssr) | Highlight code blocks (SSR compatible) |
| [@jihua/bytemd-plugin-math](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-math) | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-plugin-math/latest.svg?label=)](https://npm.im/@jihua/bytemd-plugin-math) | Support math formula |
| [@jihua/bytemd-plugin-math-ssr](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-math-ssr) | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-plugin-math-ssr/latest.svg?label=)](https://npm.im/@jihua/bytemd-plugin-math-ssr) | Support math formula (SSR compatible) |
| [@jihua/bytemd-plugin-medium-zoom](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-medium-zoom) | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-plugin-medium-zoom/latest.svg?label=)](https://npm.im/@jihua/bytemd-plugin-medium-zoom) | Zoom images like Medium |
| [@jihua/bytemd-plugin-mermaid](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-mermaid) | [![npm](https://img.shields.io/npm/v/@jihua/bytemd-plugin-mermaid/latest.svg?label=)](https://npm.im/@jihua/bytemd-plugin-mermaid) | Support Mermaid diagram |

<!-- bytemd:plugins:end -->

### Technical Overview

ByteMD uses [remark](https://github.com/remarkjs/remark) and [rehype](https://github.com/rehypejs/rehype) ecosystem to process Markdown. The complete process is as follows:

1. The markdown text is parsed to an [AST](https://github.com/syntax-tree/mdast)
2. The Markdown AST could be manipulated by several [remark plugins](https://github.com/remarkjs/remark/blob/main/doc/plugins.md)
3. The Markdown AST is transformed to a HTML AST
4. The HTML AST is sanitized for security reason
5. The HTML AST could be manipulated by several [rehype plugins](https://github.com/rehypejs/rehype/blob/main/doc/plugins.md)
6. The HTML AST is stringified to HTML
7. Some extra DOM manipulation after the HTML being rendered

It could also be described as a flowchart:

![plugin system](https://raw.githubusercontent.com/bigJiHua/bytemd/main/assets/plugin.svg)

The 2,5,7 steps are designed for user customization via ByteMD plugin API.

### Authoring a Plugin

We'll take Math formula plugin as an example to walk you through the process.

First of all, scaffold the project according to the `BytemdPlugin` type signature:

```ts
import type { BytemdPlugin } from '@jihua/bytemd'

export default function mathPlugin(): BytemdPlugin {
  return {
    // to be implement
  }
}
```

Then we look into the requirement more closely: If we want to render syntax like `$a+b$` to Math formula, there are several things we need to do:

- Support `$a+b$` syntax as a Math formula in Markdown (step 2)
- Render these nodes correctly in HTML (step 5 or 7)
- Additionally, an extra icon in the toolbar would be great for user convenience

For the first thing, luckily, we don't need to implement it with our own because [remark-math](https://github.com/remarkjs/remark-math) already did it. The only thing we need to do is to import and use it:

```diff
import type { BytemdPlugin } from '@jihua/bytemd'
+import remarkMath from 'remark-math'

export default function mathPlugin(): BytemdPlugin {
  return {
-    // to be implement
+    remark: (processor) => processor.use(remarkMath),
  }
}
```

Choose step 5 to render math during HTML generation or step 7 to render it in the browser. Compare [@jihua/bytemd-plugin-math-ssr](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-math-ssr) and [@jihua/bytemd-plugin-math](https://github.com/bigJiHua/bytemd/tree/main/packages/plugin-math).

```diff
// if we choose step 5:
import type { BytemdPlugin } from '@jihua/bytemd'
import remarkMath from 'remark-math'
+import rehypeKatex from 'rehype-katex'

export default function mathPlugin(): BytemdPlugin {
  return {
    remark: (processor) => processor.use(remarkMath),
+   rehype: (processor) => processor.use(rehypeKatex),
  }
}

// if we choose step 7 with remark-math 6:
import type { BytemdPlugin } from '@jihua/bytemd'
import remarkMath from 'remark-math'
+import katex from 'katex'
+import 'katex/dist/katex.css'

export default function mathPlugin(): BytemdPlugin {
  return {
    remark: (processor) => processor.use(remarkMath),
+   viewerEffect({ markdownBody, reportError }) {
+     const originals = new Map<HTMLElement, string>()
+     const formulas = markdownBody.querySelectorAll<HTMLElement>('code.language-math')
+     formulas.forEach((el) => {
+       const source = el.textContent ?? ''
+       const displayMode = el.parentElement?.tagName === 'PRE'
+       originals.set(el, source)
+       try {
+         katex.render(source, el, { displayMode })
+       } catch (error) {
+         el.textContent = source
+         reportError?.(error, { plugin: 'KaTeX', element: el })
+       }
+     })
+     return () => originals.forEach((source, el) => { el.textContent = source })
+   },
  }
}
```

The last thing is to add an icon to the toolbar. we use the `actions` prop to implement it:

```ts
export default function mathPlugin(): BytemdPlugin {
  return {
    actions: [
      {
        title: 'Insert an math formula',
        icon: '', // 16x16 SVG icon
        handler: {
          type: 'action',
          click(ctx) {
            // to be implement:
            // the `ctx` is an instance of `BytemdEditorContext`, which has
            // several utility methods to help operate the CodeMirror editor state.

            // remember to call `focus` to avoid lost of focus
            ctx.editor.focus()
          },
        },
      },
    ],
  }
}
```

Now we have completed a minimalist version of the plugin! For more details and references please check out the source code.

A plugin that handles dropped files itself (`editorEffect` with `editor.on('drop', …)`) runs after the built-in file handling. Since `1.22.6` the editor reads and inserts dropped text files before plugin handlers run, so a plugin can no longer cancel that insertion with `preventDefault()`. To handle some file types in a plugin, exclude them with the CodeMirror `allowDropFileTypes` option in `editorConfig` (an empty array disables the built-in insertion for all types), then process the drop in the plugin.

## Local development

This is a pnpm workspace with Svelte 5, TypeScript, CodeMirror 5 and the unified/remark/rehype rendering pipeline. Run these commands from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm generate
pnpm generate:check
pnpm test:scripts
pnpm run test --run
pnpm build
pnpm dev
```

The workspace uses upstream package names internally. The generator and the publish script map them to the fork’s npm names. Edit `scripts/readme-template.md` for the shared guide and run `pnpm generate` to render `README.md`, `docs/index.md` and `packages/bytemd/README.md` as regular files. The generator also prepares package licenses, fills missing package and TypeScript defaults, and renders the public plugin list from the manifests. `pnpm generate:check` checks for drift without writing files.

Run `pnpm format` separately. The raw `playground/src/text.md` render fixture is excluded because generic Markdown formatting changes custom block syntax and intentional long code lines. Historical audit JSON is also excluded. Keep customized plugin instructions outside generation markers; see `audit/GENERATING.md` in the repository for the scope and verified results.

The playground imports workspace package entries: the core JavaScript uses the generated `svelte/` entry under Svelte resolution, plugins use `dist/`, and theme styles use `dist/*.css`. Rebuild with `pnpm build` after source changes. If the running dev server still shows cached output or reports missing generated modules during build cleanup, restart it with `pnpm --filter playground dev --force` to reload optimized dependencies. Vitest resolves the workspace core directly to source.

`pnpm clean` uses `scripts/clean.mjs` to remove package build outputs on Windows, macOS and Linux without requiring Unix shell commands.

When adding or changing a built-in syntax, keep these parts in sync:

1. Parsing and sanitization in `packages/bytemd/src/processor.ts`, with rendering tests for valid, invalid and unsafe input; DOM helpers remain in `utils.ts`.
2. Toolbar actions in `editor.ts`, icons and the Help cheatsheet generated from those actions.
3. Styles in `markdown.scss`, including dark theme tokens where appropriate.
4. Locale keys and types in `locales/en.json`, `locales/zh_Hans.json` and `types.ts`; other locales fall back to English.
5. Examples in `playground/src/text.md` and `scripts/readme-template.md`.
6. DOM behavior in the Svelte, React, Vue 2 and Vue 3 Viewers when the feature runs after rendering. Use the shared Viewer contract tests to verify mounting, updates and cleanup.

Run the test suite, build all packages and smoke-test the playground after each batch.

## Upstream contributors

[![](https://contrib.rocks/image?repo=bytedance/bytemd)](https://github.com/bytedance/bytemd/graphs/contributors)

## License

MIT

[![FOSSA Status](https://app.fossa.com/api/projects/git%2Bgithub.com%2Fbytedance%2Fbytemd.svg?type=large)](https://app.fossa.com/projects/git%2Bgithub.com%2Fbytedance%2Fbytemd?ref=badge_large)
