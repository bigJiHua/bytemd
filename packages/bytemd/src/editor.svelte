<script lang="ts" context="module">
  import type { BytemdPlugin } from './types'

  // Per-host imperative state; see viewer.svelte for why this cannot live in
  // the component scope under the Svelte 5 legacy compiler.
  const hostStates = new WeakMap<
    HTMLElement,
    { cbs: ReturnType<NonNullable<BytemdPlugin['editorEffect']>>[] }
  >()
</script>

<script lang="ts">
  import en from '../locales/en.json'
  import { debounce, throttle } from './debounce'
  import {
    bindEditorInput,
    prepareEdit,
    createCodeMirror,
    cancelEditorInteractions,
    createEditorUtils,
    fileHostKey,
    type FileHost,
    getBuiltinActions,
    getHeadingToolAction,
    handleFileDrop,
    handleImageUpload,
    invalidateImageUploads,
    invalidatePendingFiles,
  } from './editor'
  import Help from './help.svelte'
  import { icons } from './icons'
  import { measureScrollMap, mapScrollRatio, scrollInterval } from './scroll'
  import type { SourceBlock, ScrollMap } from './scroll'
  import Status from './status.svelte'
  import Toc from './toc.svelte'
  import Toolbar from './toolbar.svelte'
  import type {
    BytemdEditorContext,
    BytemdPlugin,
    EditorProps as Props,
  } from './types'
  import Viewer from './viewer.svelte'
  import type {
    Editor as CodeMirrorEditor,
    EditorEventMap,
    KeyMap,
  } from 'codemirror'
  import type { Root } from 'hast'
  import {
    onMount,
    createEventDispatcher,
    getContext,
    onDestroy,
    tick,
    afterUpdate,
    beforeUpdate,
  } from 'svelte'

  export let value: Props['value'] = ''
  export let documentId: Props['documentId'] = undefined
  export let plugins: NonNullable<Props['plugins']> = []
  export let sanitize: Props['sanitize'] = undefined
  export let remarkRehype: Props['remarkRehype'] = undefined
  export let headingIds: Props['headingIds'] = undefined
  export let mode: NonNullable<Props['mode']> = 'auto'
  export let previewDebounce: NonNullable<Props['previewDebounce']> = 300
  export let layoutContainment: NonNullable<Props['layoutContainment']> = false
  export let placeholder: Props['placeholder'] = undefined
  export let editorConfig: Props['editorConfig'] = undefined
  export let locale: Props['locale'] = undefined
  export let uploadImages: Props['uploadImages'] = undefined
  export let overridePreview: Props['overridePreview'] = undefined
  export let maxLength: NonNullable<Props['maxLength']> = Infinity
  export let renderer: Props['renderer'] = undefined

  $: mergedLocale = { ...en, ...locale }
  const dispatch = createEventDispatcher<{ change: { value: string } }>()
  const fileHost = getContext<FileHost | undefined>(fileHostKey)

  $: actions = getBuiltinActions(mergedLocale, plugins, uploadImages)
  // Tool 面板专属条目：标题动作已从工具栏移除，只在面板里出现
  $: toolHeadingAction = getHeadingToolAction(mergedLocale)
  $: split = mode === 'split' || (mode === 'auto' && containerWidth >= 800)
  // 窄屏与模式解耦：容器 < 800 一律按移动端处理——即使宿主强制 split，
  // 也不渲染动作工具栏（用户规则：移动端不出现工具栏），改为 tab 形态 + Tool 面板
  $: narrow = containerWidth < 800
  $: effectiveSplit = split && !narrow
  $: ((_) => {
    // reset active tab
    if (split) activeTab = false
  })(split)

  let root: HTMLElement
  let editorEl: HTMLElement
  let previewEl: HTMLElement
  let bodyEl: HTMLElement
  let containerWidth = typeof window !== 'undefined' ? window.innerWidth : 800 // TODO: first screen

  let codemirror: ReturnType<typeof createCodeMirror>
  let editor: CodeMirrorEditor
  let activeTab: false | 'write' | 'preview'
  let fullscreen = false
  let sidebar: false | 'help' | 'toc' = false

  // 分屏拖拽比例（魔改新增）
  let splitRatio = 50
  let dragging = false
  let stopDrag: (() => void) | undefined
  let resizeObserver: ResizeObserver | undefined
  let destroyed = false
  let editorInput: ReturnType<typeof bindEditorInput>
  let appliedPlugins: BytemdPlugin[] | undefined
  let appliedActions: typeof actions | undefined
  let appliedDocumentId = documentId
  let appliedUploader = uploadImages
  let appliedReadOnly = editorConfig?.readOnly
  let readOnly = !!appliedReadOnly
  const refreshEditor = throttle(() => {
    editor?.refresh()
  }, 100)

  function onHandleDown(e: MouseEvent) {
    e.preventDefault()
    stopDrag?.()
    dragging = true
    const rect = bodyEl.getBoundingClientRect()
    const move = (ev: MouseEvent) => {
      ev.preventDefault()
      splitRatio = Math.round(
        Math.min(
          90,
          Math.max(10, ((ev.clientX - rect.left) / rect.width) * 100),
        ),
      )
      refreshEditor()
    }
    const up = () => {
      dragging = false
      editor?.refresh()
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      stopDrag = undefined
    }
    stopDrag = up
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }

  $: styles = (() => {
    let edit: string
    let preview: string

    if (effectiveSplit && activeTab === false) {
      if (sidebar) {
        edit = `width:calc(${splitRatio}% - ${sidebar && !narrow ? 140 : 0}px)`
        preview = `width:calc(${100 - splitRatio}% - ${sidebar && !narrow ? 140 : 0}px)`
      } else {
        edit = `width:${splitRatio}%`
        preview = `width:${100 - splitRatio}%`
      }
    } else if (activeTab === 'preview') {
      edit = 'display:none'
      preview = `width:calc(100% - ${sidebar && !narrow ? 280 : 0}px)`
    } else {
      edit = `width:calc(100% - ${sidebar && !narrow ? 280 : 0}px)`
      preview = 'display:none'
      // TODO: use width:0 to make scroll sync work until
      // the position calculation improved (causes white screen after switching to editor only)
    }

    return { edit, preview }
  })()

  $: context = (() => {
    const context: BytemdEditorContext = {
      // @ts-ignore
      codemirror,
      editor,
      root,
      isDestroyed: () => destroyed,
      ...fileHost,
      // @ts-ignore
      ...createEditorUtils(codemirror, editor),
    }
    return context
  })()

  // Per-host imperative holders; see viewer.svelte / hostStates for why a
  // component-scope object is not safe under the Svelte 5 legacy compiler.
  function host() {
    if (!root) return undefined
    let state = hostStates.get(root)
    if (!state) hostStates.set(root, (state = { cbs: [] }))
    return state
  }
  let keyMap: KeyMap = {}

  function on() {
    const effectContext: BytemdEditorContext = {
      codemirror,
      editor,
      root,
      ...createEditorUtils(codemirror, editor),
      isDestroyed: () => destroyed,
    }
    host()!.cbs = plugins.map((p) => p.editorEffect?.(effectContext))
  }

  function bindShortcuts() {
    if (appliedActions) editor.removeKeyMap(keyMap)
    keyMap = {}
    // 递归收集快捷键（含下拉子项），否则动作收进下拉后其快捷键会丢失
    const collectShortcuts = (items: typeof actions.leftActions): void => {
      items.forEach(({ handler }) => {
        if (!handler) return
        if (handler.type === 'action' && handler.shortcut) {
          keyMap[handler.shortcut] = () => {
            if (prepareEdit(context)) handler.click(context)
          }
        }
        if (handler.type === 'dropdown') collectShortcuts(handler.actions)
      })
    }
    collectShortcuts(actions.leftActions)
    editor.addKeyMap(keyMap)
    appliedActions = actions
  }

  function off() {
    const state = host()
    if (!state) return
    const cleanups = state.cbs
    state.cbs = []
    cleanups.forEach((cb) => cb && cb())
  }

  let debouncedValue = value
  let setDebouncedValue: ReturnType<typeof debounce<[string]>>
  $: {
    setDebouncedValue?.cancel()
    if (!destroyed) {
      setDebouncedValue = debounce((nextValue: string) => {
        if (destroyed) return
        debouncedValue = nextValue
        overridePreview?.(previewEl, {
          value: nextValue,
          plugins,
          sanitize,
          remarkRehype,
          renderer,
        })
      }, previewDebounce)
    }
  }
  $: setDebouncedValue(value)

  function discardPendingEdits() {
    invalidatePendingFiles(editor)
    editorInput.discard()
  }

  $: if (editor && appliedUploader !== uploadImages) {
    appliedUploader = uploadImages
    invalidateImageUploads(editor)
  }

  $: if (editor && appliedReadOnly !== editorConfig?.readOnly) {
    appliedReadOnly = editorConfig?.readOnly
    editor.setOption('readOnly', appliedReadOnly ?? false)
  }

  $: if (editor) {
    const switched = !Object.is(appliedDocumentId, documentId)
    const replaced = value !== editor.getValue()
    appliedDocumentId = documentId
    if (switched || replaced) {
      discardPendingEdits()
      editor.operation(() => {
        if (replaced) editor.setValue(value)
        else editor.setCursor({ line: editor.firstLine(), ch: 0 })
        editor.clearHistory()
      })
    }
  }

  beforeUpdate(() => {
    if (editor && appliedPlugins !== plugins) off()
  })
  afterUpdate(() => {
    if (!editor || destroyed) return
    if (appliedPlugins !== plugins) {
      on()
      appliedPlugins = plugins
    }
    if (appliedActions !== actions) bindShortcuts()
  })

  // Scroll sync vars
  let syncEnabled = true
  let sourceBlocks: SourceBlock[] = []
  let renderedValue: string | undefined
  let previewMatchesEditor = false
  let invalidateScrollMap = () => {}
  let updateObservedLayout = () => {}
  let hast: Root = { type: 'root', children: [] }
  let currentBlockIndex = 0

  function scrollToBlock(id: string | undefined) {
    const blocks = previewEl.querySelectorAll<HTMLElement>(
      '[data-bytemd-block]',
    )
    const targets = [...blocks].filter(
      (node) => node.dataset.bytemdBlock === id,
    )
    if (targets.length === 1) targets[0].scrollIntoView()
  }

  onMount(() => {
    // RO 在部分环境（IAB 空闲合成器）不派发：挂载即量一次，并挂 resize 兜底。
    // jsdom 等无布局环境 offsetWidth=0，跳过（回落初始 window.innerWidth）。
    const measureContainer = () => {
      if (root && root.offsetWidth > 0) containerWidth = root.offsetWidth
    }
    measureContainer()
    window.addEventListener('resize', measureContainer)

    codemirror = createCodeMirror()

    editor = codemirror(editorEl, {
      value,
      mode: 'yaml-frontmatter',
      lineWrapping: true,
      tabSize: 8, // keep consistent with preview: https://developer.mozilla.org/en-US/docs/Web/CSS/tab-size#formal_definition
      indentUnit: 4, // nested ordered list does not work with 2 spaces
      extraKeys: {
        Enter: 'newlineAndIndentContinueMarkdownList',
      }, // https://github.com/codemirror/CodeMirror/blob/c955a0fb02d9a09cf98b775cb94589e4980303c1/mode/markdown/index.html#L359
      ...editorConfig,
      placeholder,
    })
    editorInput = bindEditorInput(editor)

    // https://github.com/codemirror/CodeMirror/issues/2428#issuecomment-39315423
    // https://github.com/codemirror/CodeMirror/issues/988#issuecomment-392232020
    editor.addKeyMap({
      Tab: 'indentMore',
      'Shift-Tab': 'indentLess',
    })

    const changeHandler: EditorEventMap['change'] = (_, change) => {
      if (change.origin === 'setValue') discardPendingEdits()
      const nextValue = editor.getValue()
      previewMatchesEditor = nextValue === renderedValue
      invalidateScrollMap()
      dispatch('change', { value: nextValue })
    }
    const optionHandler: EditorEventMap['optionChange'] = (_, option) => {
      if (option !== 'readOnly') return
      readOnly = editor.isReadOnly()
      if (readOnly) discardPendingEdits()
    }
    editor.on('change', changeHandler)
    editor.on('optionChange', optionHandler)
    editor.on('swapDoc', discardPendingEdits)

    let map: ScrollMap | undefined
    let dirty = true
    let dimensions = ''
    let expectedEditorTop: number | undefined
    let expectedPreviewTop: number | undefined
    invalidateScrollMap = () => {
      dirty = true
      // Layout can change while CodeMirror renders a programmatic jump.
      // Keep its pending feedback marker; the next scroll consumes it only
      // when the actual position matches, so manual movement still proceeds.
    }
    const getScrollMap = () => {
      if (overridePreview || !previewMatchesEditor) return
      const info = editor.getScrollInfo()
      const nextDimensions = [
        info.height,
        info.clientHeight,
        info.clientWidth,
        previewEl.scrollHeight,
        previewEl.clientHeight,
        previewEl.clientWidth,
      ].join(',')
      if (dirty || dimensions !== nextDimensions) {
        dirty = false
        dimensions = nextDimensions
        map = measureScrollMap(
          previewEl,
          sourceBlocks,
          info.height - info.clientHeight,
          (line) => editor.heightAtLine(line, 'local'),
        )
      }
      return map
    }
    const editorScrollHandler = () => {
      if (!syncEnabled) return
      const info = editor.getScrollInfo()
      if (expectedEditorTop !== undefined) {
        const expected = expectedEditorTop
        expectedEditorTop = undefined
        if (Math.abs(info.top - expected) <= 1) return
      }
      const map = getScrollMap()
      if (!map) return
      const leftRatio = info.top / (info.height - info.clientHeight)
      const rightRatio = mapScrollRatio(leftRatio, map.edit, map.preview)
      if (rightRatio === undefined) return
      const top = rightRatio * (previewEl.scrollHeight - previewEl.clientHeight)
      if (Math.abs(previewEl.scrollTop - top) <= 1) return
      expectedPreviewTop = top
      previewEl.scrollTo(0, top)
    }
    const previewScrollHandler = () => {
      const map = getScrollMap()
      if (!map) return
      const rightRatio =
        previewEl.scrollTop / (previewEl.scrollHeight - previewEl.clientHeight)
      if (!Number.isFinite(rightRatio)) return
      currentBlockIndex =
        rightRatio >= 1
          ? map.tocBlocks[map.tocBlocks.length - 1]
          : map.tocBlocks[scrollInterval(rightRatio, map.toc)]
      if (!syncEnabled) return
      if (expectedPreviewTop !== undefined) {
        const expected = expectedPreviewTop
        expectedPreviewTop = undefined
        if (Math.abs(previewEl.scrollTop - expected) <= 1) return
      }
      const leftRatio = mapScrollRatio(rightRatio, map.preview, map.edit)
      if (leftRatio === undefined) return
      const info = editor.getScrollInfo()
      const top = leftRatio * (info.height - info.clientHeight)
      if (Math.abs(info.top - top) <= 1) return
      expectedEditorTop = top
      editor.scrollTo(0, top)
    }

    editor.on('scroll', editorScrollHandler)
    previewEl.addEventListener('scroll', previewScrollHandler, {
      passive: true,
    })

    const layoutObserver = new ResizeObserver(invalidateScrollMap)
    layoutObserver.observe(previewEl)
    layoutObserver.observe(editor.getScrollerElement())
    const sizer = editorEl.querySelector<HTMLElement>('.CodeMirror-sizer')
    if (sizer) layoutObserver.observe(sizer)
    let observedBody: HTMLElement | undefined
    updateObservedLayout = () => {
      const body = previewEl.querySelector<HTMLElement>('.markdown-body')
      if (body === observedBody) return
      if (observedBody) layoutObserver.unobserve(observedBody)
      observedBody = body ?? undefined
      if (observedBody) layoutObserver.observe(observedBody)
    }
    updateObservedLayout()
    const mutations = new MutationObserver(() => {
      invalidateScrollMap()
      updateObservedLayout()
    })
    mutations.observe(previewEl, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'open', 'data-bytemd-block'],
    })
    previewEl.addEventListener('load', invalidateScrollMap, true)
    previewEl.addEventListener('error', invalidateScrollMap, true)
    previewEl.addEventListener('toggle', invalidateScrollMap, true)
    const fonts = document.fonts
    fonts?.addEventListener('loadingdone', invalidateScrollMap)

    const handleImages = (event: Event, data: DataTransfer | null) => {
      if (!uploadImages || !data || event.defaultPrevented) return false
      const files = Array.from(data.files ?? []).filter((file) =>
        file.type.startsWith('image/'),
      )
      if (!files.length) {
        for (const item of Array.from(data.items ?? [])) {
          if (!item.type.startsWith('image/')) continue
          const file = item.getAsFile()
          if (file) files.push(file)
        }
      }
      if (!files.length) return false
      event.preventDefault()
      void handleImageUpload(context, uploadImages, files)
      return true
    }

    const dropHandler = (_: CodeMirrorEditor, event: DragEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest('[cm-ignore-events="true"]')
      )
        return
      if (!handleImages(event, event.dataTransfer)) {
        void handleFileDrop(context, event)
      }
    }
    const pasteHandler = (_: CodeMirrorEditor, event: ClipboardEvent) => {
      handleImages(event, event.clipboardData)
    }
    editor.on('drop', dropHandler)
    editor.on('paste', pasteHandler)

    resizeObserver = new ResizeObserver((entries) => {
      // 无布局环境（jsdom）上报 0 宽，忽略以免误判窄屏
      const w = entries[0].contentRect.width
      if (w > 0) containerWidth = w
      invalidateScrollMap()
    })
    resizeObserver.observe(root, { box: 'border-box' })

    // No need to call `on` because cm instance would change once after init
    return () => {
      window.removeEventListener('resize', measureContainer)
      layoutObserver.disconnect()
      mutations.disconnect()
      previewEl.removeEventListener('load', invalidateScrollMap, true)
      previewEl.removeEventListener('error', invalidateScrollMap, true)
      previewEl.removeEventListener('toggle', invalidateScrollMap, true)
      fonts?.removeEventListener('loadingdone', invalidateScrollMap)
      invalidateScrollMap = updateObservedLayout = () => {}
      editor.off('change', changeHandler)
      editor.off('optionChange', optionHandler)
      editor.off('swapDoc', discardPendingEdits)
      editor.off('scroll', editorScrollHandler)
      editor.off('drop', dropHandler)
      editor.off('paste', pasteHandler)
      previewEl.removeEventListener('scroll', previewScrollHandler)
    }
  })
  onDestroy(() => {
    destroyed = true
    if (editor) {
      invalidatePendingFiles(editor)
      editorInput.destroy()
      cancelEditorInteractions(editor)
    }
    // Svelte 5 runs destroy callbacks after DOM removal, so the blur event
    // no longer reaches CodeMirror. Clear the blink interval handle directly
    // so a focused, detached editor cannot keep it (and its DOM) alive.
    const blinker = (editor as unknown as { display?: { blinker?: unknown } })
      ?.display?.blinker
    if (blinker !== undefined && blinker !== null) clearInterval(blinker)
    // A focused, detached CodeMirror otherwise keeps its document/DOM alive
    // until the cursor interval notices the lost focus. Stop it immediately
    // through the public option and let the input stop its focus polling.
    editor?.setOption('cursorBlinkRate', 0)
    editor?.getInputField().blur()
    setDebouncedValue?.cancel()
    refreshEditor.cancel()
    editor?.removeKeyMap(keyMap)
    off()
    stopDrag?.()
    resizeObserver?.disconnect()
  })
</script>

<div
  class="bytemd"
  class:bytemd-split={effectiveSplit && activeTab === false}
  class:bytemd-fullscreen={fullscreen}
  class:bytemd-dragging={dragging}
  class:bytemd-narrow={narrow}
  bind:this={root}
>
  <Toolbar
    {context}
    split={effectiveSplit}
    {narrow}
    {activeTab}
    {sidebar}
    {fullscreen}
    rightAfferentActions={readOnly ? [] : actions.rightActions}
    locale={mergedLocale}
    actions={readOnly ? [] : actions.leftActions}
    on:tab={(e) => {
      const v = e.detail
      if (effectiveSplit) {
        activeTab = activeTab === v ? false : v
      } else {
        activeTab = v
      }

      if (activeTab === 'write') {
        tick().then(() => {
          !destroyed && editor && editor.focus()
        })
      }

      if (v === 'write') {
        tick().then(() => {
          // https://github.com/bytedance/bytemd/issues/232
          // https://github.com/codemirror/codemirror5/issues/3270
          !destroyed && editor && editor.setSize(null, null)
        })
      }
    }}
    on:click={(e) => {
      switch (e.detail) {
        case 'fullscreen':
          fullscreen = !fullscreen
          break
        case 'help':
          sidebar = sidebar === 'help' ? false : 'help'
          break
        case 'toc':
          sidebar = sidebar === 'toc' ? false : 'toc'
          break
      }
    }}
  />
  <div
    class="bytemd-body"
    class:bytemd-body-contained={layoutContainment}
    bind:this={bodyEl}
  >
    <div class="bytemd-editor" style={styles.edit} bind:this={editorEl} />
    {#if effectiveSplit && activeTab === false}
      <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
      <div
        class="bytemd-split-handle"
        on:mousedown={onHandleDown}
        on:keydown={(e) => {
          if (e.code === 'Enter') {
            e.preventDefault()
            splitRatio = 50
            refreshEditor()
            return
          }
          const delta =
            e.code === 'ArrowLeft' || e.code === 'ArrowUp'
              ? -5
              : e.code === 'ArrowRight' || e.code === 'ArrowDown'
                ? 5
                : 0
          if (!delta) return
          e.preventDefault()
          splitRatio = Math.min(90, Math.max(10, splitRatio + delta))
          refreshEditor()
        }}
        role="separator"
        aria-orientation="vertical"
        aria-label={mergedLocale.resize}
        aria-valuemin="10"
        aria-valuemax="90"
        aria-valuenow={splitRatio}
        tabindex="0"
      />
    {/if}
    <div bind:this={previewEl} class="bytemd-preview" style={styles.preview}>
      {#if !overridePreview && (split || activeTab === 'preview')}
        <Viewer
          value={debouncedValue}
          {plugins}
          {sanitize}
          {remarkRehype}
          {headingIds}
          {renderer}
          locale={mergedLocale}
          sourceMap={true}
          on:hast={(e) => {
            hast = e.detail.hast
            sourceBlocks = e.detail.blocks
            renderedValue = e.detail.file ? e.detail.value : undefined
            previewMatchesEditor = renderedValue === editor?.getValue()
            currentBlockIndex = 0
            invalidateScrollMap()
            updateObservedLayout()
          }}
        />
      {/if}
    </div>
    <div class="bytemd-sidebar" class:bytemd-hidden={sidebar === false}>
      <div
        class="bytemd-sidebar-close"
        on:click={() => {
          sidebar = false
        }}
        on:keydown|self={(e) => {
          if (['Enter', 'Space'].includes(e.code)) {
            sidebar = false
          }
        }}
        role="button"
        tabindex="0"
        aria-label={sidebar === 'toc'
          ? mergedLocale.closeToc
          : mergedLocale.closeHelp}
      >
        {@html icons.Close}
      </div>
      <Help
        on:use={() => {
          sidebar = false
          if (!effectiveSplit) {
            activeTab = 'write'
            tick().then(() => {
              if (destroyed || !editor) return
              editor.setSize(null, null)
              editor.focus()
            })
          }
        }}
        locale={mergedLocale}
        actions={actions.leftActions}
        extraActions={[toolHeadingAction]}
        {context}
        {readOnly}
        {narrow}
        visible={sidebar === 'help'}
      />
      <Toc
        {hast}
        locale={mergedLocale}
        {currentBlockIndex}
        on:click={(e) => scrollToBlock(e.detail.blockId)}
        visible={sidebar === 'toc'}
      />
    </div>
  </div>
  {#if !narrow}
    <Status
      locale={mergedLocale}
      showSync={!overridePreview && effectiveSplit}
      value={debouncedValue}
      {syncEnabled}
      islimited={value.length > maxLength}
      on:sync={(e) => {
        syncEnabled = e.detail
      }}
      on:top={() => {
        editor.scrollTo(null, 0)
        previewEl.scrollTo({ top: 0 })
      }}
    />
  {/if}
</div>
