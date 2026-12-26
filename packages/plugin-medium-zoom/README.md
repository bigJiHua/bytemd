# @jihua/bytemd-plugin-medium-zoom

[![npm latest](https://img.shields.io/npm/v/@jihua/bytemd-plugin-medium-zoom/latest.svg?label=latest)](https://npm.im/@jihua/bytemd-plugin-medium-zoom)

ByteMD plugin to zoom images like Medium

<!-- bytemd:usage:start -->

## Usage

```sh
npm install @jihua/bytemd@1 @jihua/bytemd-plugin-medium-zoom@1
```

```js
import { Editor } from '@jihua/bytemd'
import mediumZoom from '@jihua/bytemd-plugin-medium-zoom'
import '@jihua/bytemd/dist/index.css'

const editor = new Editor({
  target: document.body,
  props: { value: '', plugins: [mediumZoom()] },
})

editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
```

<!-- bytemd:usage:end -->

## Lightbox UI

The plugin renders its own lightbox around medium-zoom:

- dark translucent backdrop with blur, image fitted with a viewport margin
- close button, caption from `title`/`alt`, and `2 / 5` counter with previous/next controls for multiple images
- `Esc`, `ArrowLeft` / `ArrowRight`, backdrop click; body scroll lock and focus restore
- images inside a `---text---` divider (`.bytemd-hr-text`) are excluded from zoom
- overlay, zoomed image and UI use the top z-index range, so host overlays cannot cover them

`background`, `margin` and `filter` can still be overridden through plugin options.

The same plugin object can serve multiple viewers. Each effect owns its images, options, UI and cleanup; removing one viewer leaves the others attached. A shared controller allows one open image per document and keeps medium-zoom's global listeners from accumulating across repeated mounts. Cleanup releases the viewer's UI and scroll lock, including when it is removed during an open transition.

## License

MIT
