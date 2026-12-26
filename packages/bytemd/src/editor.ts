import { icons } from './icons'
import type {
  BytemdPlugin,
  BytemdAction,
  EditorProps,
  BytemdLocale,
  BytemdEditorContext,
} from './types'
import type { Editor, Position } from 'codemirror'
import type CodeMirror from 'codemirror'
import factory from 'codemirror-ssr'
import usePlaceholder from 'codemirror-ssr/addon/display/placeholder.js'
import useContinuelist from 'codemirror-ssr/addon/edit/continuelist.js'
import useOverlay from 'codemirror-ssr/addon/mode/overlay.js'
import useGfm from 'codemirror-ssr/mode/gfm/gfm.js'
import useMarkdown from 'codemirror-ssr/mode/markdown/markdown.js'
import useXml from 'codemirror-ssr/mode/xml/xml.js'
import useYamlFrontmatter from 'codemirror-ssr/mode/yaml-frontmatter/yaml-frontmatter.js'
import useYaml from 'codemirror-ssr/mode/yaml/yaml.js'
import selectFiles from 'select-files'
import { tick } from 'svelte'

// CodeMirror's factory installs window listeners and owns measuring DOM.
// Reuse the initialized runtime in a document; editor instances keep their
// own documents, history, selection and options.
const codeMirrorRuntimes = new WeakMap<Document, typeof CodeMirror>()

export function createCodeMirror() {
  const existing = codeMirrorRuntimes.get(document)
  if (existing) return existing
  const codemirror = factory()
  usePlaceholder(codemirror)
  useOverlay(codemirror)
  useXml(codemirror) // inline html highlight
  useMarkdown(codemirror)
  useGfm(codemirror)
  useYaml(codemirror)
  useYamlFrontmatter(codemirror)
  useContinuelist(codemirror)
  codeMirrorRuntimes.set(document, codemirror)
  return codemirror
}

/** CM5 has no destroy API; its active mouse callbacks own document listeners. */
export function cancelEditorInteractions(editor: Editor) {
  const { selectingText, draggingText } = editor.state
  if (typeof selectingText === 'function') selectingText()
  if (typeof draggingText === 'function') {
    // Complete only this editor's drag. Disable focus before the callback (and
    // its delayed focus workaround), without dispatching events to peers.
    editor.state.delayingBlurEvent = false
    editor.setOption('readOnly', 'nocursor')
    draggingText(new Event('mouseup', { cancelable: true }))
  }
}

const editorInputs = new WeakMap<
  Editor,
  {
    prepareAction(): boolean
    waitForInput(): Promise<void> | undefined
  }
>()

export function bindEditorInput(editor: Editor) {
  const { input } = (
    editor as Editor & {
      display: {
        input: {
          composing?: { range?: { clear(): void }; done?: boolean } | null
          readDOMTimeout?: ReturnType<typeof setTimeout> | null
          readFromDOMSoon?(): void
          updateFromDOM?(): void
          reset(): void
        }
      }
    }
  ).display
  const field = editor.getInputField()
  let resume: (() => void) | undefined
  const isComposing = () => input.composing && !input.composing.done
  const release = () => {
    resume?.()
    resume = undefined
  }
  const finishComposition = () => {
    if (input.composing?.done) input.readFromDOMSoon?.()
    if (!isComposing()) release()
  }
  function flushDOM() {
    if (
      input.readDOMTimeout == null ||
      !input.updateFromDOM ||
      isComposing() ||
      editor.isReadOnly()
    )
      return false
    input.composing = null
    input.updateFromDOM()
    return true
  }
  const beforeKey = (event: KeyboardEvent) => {
    if (
      !event.isComposing &&
      (event.ctrlKey || event.metaKey || event.altKey || event.key.length > 1)
    )
      flushDOM()
  }
  field.addEventListener('compositionend', finishComposition)
  field.addEventListener('blur', finishComposition)
  if (input.updateFromDOM) field.addEventListener('keydown', beforeKey, true)
  editorInputs.set(editor, {
    prepareAction() {
      if (isComposing()) return false
      flushDOM()
      return true
    },
    waitForInput() {
      if (isComposing()) {
        return new Promise<void>((resolve) => {
          resume = resolve
        })
      }
      if (flushDOM()) return tick()
    },
  })

  function discard(destroying = false) {
    release()
    const { composing } = input
    if (!composing && input.readDOMTimeout == null) return
    const focused = composing && !composing.done && editor.hasFocus()
    input.composing = null
    composing?.range?.clear()
    if (focused) field.blur()
    if (input.readDOMTimeout != null) {
      clearTimeout(input.readDOMTimeout)
      input.readDOMTimeout = null
    }
    if (destroying) return
    if (input.readFromDOMSoon) editor.refresh()
    else input.reset()
    if (
      focused &&
      editor.getOption('readOnly') !== 'nocursor' &&
      field.ownerDocument.activeElement === field.ownerDocument.body
    ) {
      field.focus({ preventScroll: true })
    }
  }

  return {
    discard,
    destroy() {
      editorInputs.delete(editor)
      field.removeEventListener('compositionend', finishComposition)
      field.removeEventListener('blur', finishComposition)
      field.removeEventListener('keydown', beforeKey, true)
      discard(true)
    },
  }
}

export type EditorUtils = ReturnType<typeof createEditorUtils>

export function createEditorUtils(
  codemirror: typeof CodeMirror,
  editor: Editor,
) {
  return {
    /**
     * Wrap text with decorators, for example:
     *
     * `text -> *text*`
     */
    wrapText(before: string, after = before, selectInSuffix?: string) {
      const range = editor.somethingSelected()
        ? editor.listSelections()[0] // only handle the first selection
        : editor.findWordAt(editor.getCursor())

      const from = range.from() // use from/to instead of anchor/head for reverse select
      const to = range.to()
      const text = editor.getRange(from, to)
      const start = editor.indexFromPos(from)
      const end = editor.indexFromPos(to)
      const fromBefore = editor.posFromIndex(Math.max(0, start - before.length))
      const toAfter = editor.posFromIndex(end + after.length)
      const reversed = codemirror.cmpPos(range.anchor, range.head) > 0
      const wrapped =
        start >= before.length &&
        editor.getRange(fromBefore, from) === before &&
        editor.getRange(to, toAfter) === after
      const replacement = wrapped ? text : before + text + after
      const replaceFrom = wrapped ? fromBefore : from
      const generation = editor.changeGeneration()
      editor.replaceRange(replacement, replaceFrom, wrapped ? toAfter : to)
      if (editor.changeGeneration() === generation) return

      const offset = wrapped ? start - before.length : start
      const replaceTo = editor.posFromIndex(offset + replacement.length)
      if (editor.getRange(replaceFrom, replaceTo) !== replacement) return
      const selectionStart = wrapped ? offset : offset + before.length
      if (!wrapped && selectInSuffix && after.includes(selectInSuffix)) {
        const target =
          selectionStart + text.length + after.indexOf(selectInSuffix)
        editor.setSelection(
          editor.posFromIndex(target),
          editor.posFromIndex(target + selectInSuffix.length),
        )
        return
      }
      const selectionFrom = editor.posFromIndex(selectionStart)
      const selectionTo = editor.posFromIndex(selectionStart + text.length)
      editor.setSelection(
        reversed ? selectionTo : selectionFrom,
        reversed ? selectionFrom : selectionTo,
      )
    },
    /**
     * replace multiple lines
     *
     * `line -> # line`
     */
    replaceLines(replace: Parameters<Array<string>['map']>[0]) {
      const [selection] = editor.listSelections()

      const range = [
        codemirror.Pos(selection.from().line, 0),
        codemirror.Pos(selection.to().line),
      ] as const
      const separator = editor.getDoc().lineSeparator()
      const lines = editor.getRange(...range).split(separator)
      const replacement = lines.map(replace).join(separator)
      const generation = editor.changeGeneration()
      editor.replaceRange(replacement, ...range)
      if (
        editor.changeGeneration() !== generation &&
        editor.getRange(...range) === replacement
      ) {
        editor.setSelection(...range)
      }
    },
    /**
     * Append a block based on the cursor position
     */
    appendBlock(content: string): Position {
      const cursor = editor.getCursor()
      const lines = content.split(/\r\n?|\n/)
      // find the first blank line

      let emptyLine = -1
      for (let i = cursor.line; i < editor.lineCount(); i++) {
        if (!editor.getLine(i).trim()) {
          emptyLine = i
          break
        }
      }
      if (emptyLine === -1) {
        // Keep both line breaks and the block in a single undo step.
        const last = editor.lastLine()
        const end = codemirror.Pos(last, editor.getLine(last).length)
        editor.replaceRange(['', '', ...lines], end)
        return codemirror.Pos(last + 2, 0)
      }

      editor.replaceRange(['', ...lines], codemirror.Pos(emptyLine))
      return codemirror.Pos(emptyLine + 1, 0)
    },
    /**
     * Triggers a virtual file input and let user select files
     *
     * https://www.npmjs.com/package/select-files
     */
    selectFiles,
  }
}

export function findStartIndex(num: number, nums: number[]) {
  let startIndex = nums.length - 2
  for (let i = 0; i < nums.length; i++) {
    if (num < nums[i]) {
      startIndex = i - 1
      break
    }
  }
  startIndex = Math.max(startIndex, 0) // ensure >= 0
  return startIndex
}

const getShortcutWithPrefix = (key: string, shift = false) => {
  const shiftPrefix = shift ? 'Shift-' : ''
  const CmdPrefix =
    typeof navigator !== 'undefined' && /Mac/.test(navigator.platform)
      ? 'Cmd-'
      : 'Ctrl-'
  return shiftPrefix + CmdPrefix + key
}

interface FileSession {
  uploader: symbol
  lastWrite?: Promise<void>
}

const fileSessions = new WeakMap<Editor, FileSession>()

export const fileHostKey = Symbol('bytemd:fileHost')
export type FileHost = { waitForFileCommit?: () => Promise<void> }

function flushFileProps(context: BytemdEditorContext & FileHost) {
  return context.waitForFileCommit && !context.isDestroyed?.()
    ? context.waitForFileCommit().then(tick)
    : tick()
}

export function invalidateImageUploads(editor: Editor) {
  const session = fileSessions.get(editor)
  if (session) session.uploader = Symbol()
}

export function invalidatePendingFiles(editor: Editor) {
  fileSessions.delete(editor)
}

export function canEdit({ editor, isDestroyed }: BytemdEditorContext) {
  return !!editor && !isDestroyed?.() && !editor.isReadOnly()
}

export function prepareEdit(context: BytemdEditorContext) {
  if (!canEdit(context)) return false
  const input = editorInputs.get(context.editor)
  return !input || (input.prepareAction() && canEdit(context))
}

function captureSession(context: BytemdEditorContext, kind: 'image' | 'text') {
  const { editor } = context
  const session = fileSessions.get(editor) ?? { uploader: Symbol() }
  fileSessions.set(editor, session)
  const { uploader } = session
  const current = () =>
    fileSessions.get(editor) === session &&
    (kind === 'text' || session.uploader === uploader) &&
    canEdit(context)

  function commit(edit: () => void) {
    if (!current()) return
    const write = async () => {
      while (current()) {
        await flushFileProps(context)
        if (!current()) return
        const pending = editorInputs.get(editor)?.waitForInput()
        if (!pending) return edit()
        await pending
      }
    }
    const task = session.lastWrite?.then(write, write) ?? write()
    session.lastWrite = task
    return task.finally(() => {
      if (session.lastWrite === task) session.lastWrite = undefined
    })
  }
  return { current, commit }
}

function readDroppedText(file: File) {
  return new Promise<string | undefined>((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const text = reader.result
      resolve(
        typeof text === 'string' && !/[\x00-\x08\x0e-\x1f]{2}/.test(text)
          ? text
          : undefined,
      )
    }
    reader.readAsText(file)
  })
}

export async function handleFileDrop(
  context: BytemdEditorContext,
  event: DragEvent,
) {
  const files = event.dataTransfer?.files
  if (!files?.length || event.defaultPrevented) return
  event.preventDefault()
  if (!canEdit(context)) return
  const { editor } = context
  const allowed = editor.getOption('allowDropFileTypes')
  const accepted = Array.from(files).filter(
    (file) => !allowed || allowed.includes(file.type),
  )
  if (!accepted.length) return
  const { current, commit } = captureSession(context, 'text')
  const position = editor.coordsChar(
    { left: event.clientX, top: event.clientY },
    'window',
  )
  const contents = await Promise.all(
    accepted.map((file) => readDroppedText(file).catch(() => undefined)),
  )
  return commit(() => {
    const separator = editor.getDoc().lineSeparator()
    const inserted = contents
      .filter((content): content is string => content !== undefined)
      .map((content) => content.replace(/\r\n?|\n/g, () => separator))
      .join(separator)
    if (!inserted) return
    editor.operation(() => {
      const offset = editor.indexFromPos(position)
      const generation = editor.changeGeneration()
      editor.replaceRange(inserted, position, position, 'paste')
      if (editor.changeGeneration() === generation || !current()) return
      const from = editor.posFromIndex(offset)
      const to = editor.posFromIndex(offset + inserted.length)
      if (editor.getRange(from, to) === inserted) editor.setSelection(from, to)
    })
  })
}

export async function handleImageUpload(
  context: BytemdEditorContext,
  uploadImages: NonNullable<EditorProps['uploadImages']>,
  input?: File[],
) {
  if (!canEdit(context)) return
  const { editor, appendBlock, codemirror } = context
  const { current, commit } = captureSession(context, 'image')
  let files: File[]
  let imgs: Awaited<ReturnType<typeof uploadImages>>
  try {
    files =
      input ??
      Array.from(
        (await selectFiles({ accept: 'image/*', multiple: true })) ?? [],
      )
    if (!input) await flushFileProps(context)
    if (!files.length || !current()) return
    imgs = await uploadImages(files)
  } catch (error) {
    await flushFileProps(context)
    if (current()) console.error(error)
    return
  }
  if (!imgs?.length || !current()) return
  const escapeText = (text: string) =>
    text
      .replace(/\r\n?|\n/g, ' ')
      .replace(/&/g, '&amp;')
      .replace(/[\\[\]"*_`<>!]/g, '\\$&')
  // Angle destinations preserve balanced/unbalanced parentheses; encode characters
  // that would terminate the destination or turn it into multiple lines.
  const escapeUrl = (url: string) =>
    url.replace(/[<>\\\s]/g, (char) => encodeURIComponent(char))
  const block = imgs
    .map(({ url, alt, title }, index) => {
      alt = alt ?? files[index]?.name ?? ''
      return `![${escapeText(alt)}](<${escapeUrl(url)}>${
        title ? ` "${escapeText(title)}"` : ''
      })`
    })
    .join('\n\n')
  return commit(() => {
    const generation = editor.changeGeneration()
    const pos = appendBlock(block)
    if (!current() || editor.changeGeneration() === generation) return
    const end = codemirror.Pos(pos.line + imgs.length * 2 - 2)
    if (editor.getRange(pos, end, '\n') !== block) return
    editor.setSelection(pos, end)
    if (current()) editor.focus()
  })
}

function insertLink(prefix: '[' | '![') {
  return ({ editor, wrapText }: BytemdEditorContext) => {
    wrapText(prefix, '](url)', 'url')
    editor.focus()
  }
}

/**
 * 标题工具：不进工具栏（已按移动端反馈移除），仅供 Tool 面板使用。
 * 面板以手风琴展开 H1-H6 预设；父行【使用】应用一级标题。
 */
export function getHeadingToolAction(locale: BytemdLocale): BytemdAction {
  const headingUse = (level: number) => ({
    type: 'action' as const,
    click({
      replaceLines,
      editor,
    }: {
      replaceLines: (fn: (line: string) => string) => void
      editor: { focus: () => void }
    }) {
      replaceLines((line) => {
        line = line.trim().replace(/^#*/, '').trim()
        line = '#'.repeat(level) + ' ' + line
        return line
      })
      editor.focus()
    },
  })
  return {
    title: locale.headingText,
    group: 'heading',
    icon: icons.H,
    cheatsheet: `# ${locale.headingText}`,
    handler: {
      type: 'dropdown',
      actions: [1, 2, 3, 4, 5, 6].map((level) => ({
        title: locale[`h${level}` as keyof BytemdLocale],
        group: 'heading',
        icon: [
          icons.H1,
          icons.H2,
          icons.H3,
          icons.LevelFourTitle,
          icons.LevelFiveTitle,
          icons.LevelSixTitle,
        ][level - 1],
        cheatsheet: `${'#'.repeat(level)} ${locale.headingText}`,
        handler: headingUse(level),
      })),
    },
  }
}

export function getBuiltinActions(
  locale: BytemdLocale,
  plugins: BytemdPlugin[],
  uploadImages: EditorProps['uploadImages'],
): { leftActions: BytemdAction[]; rightActions: BytemdAction[] } {
  const rangeStyleAction = (
    kind: 'size' | 'color' | 'bg',
    value: string,
    title: string,
    icon?: string,
  ): BytemdAction => {
    const open = `[${kind}=${value}]`
    const close = `[/${kind}]`
    const existingRange = new RegExp(
      `^\\[${kind}=[^\\]]+\\]([\\s\\S]*)\\[\\/${kind}\\]$`,
      'i',
    )

    return {
      title,
      icon,
      handler: {
        type: 'action',
        click({ editor, codemirror }) {
          const selected = editor.getSelection()

          if (selected) {
            const existing = selected.match(existingRange)
            editor.replaceSelection(
              open + (existing ? existing[1] : selected) + close,
            )
            editor.focus()
            return
          }

          const from = editor.getCursor('from')
          const lineText = editor.getLine(from.line) ?? ''
          const prefix =
            lineText.match(
              /^(\s*(?:(?:#{1,6}|>|[-*+]|\d+\.)\s+(?:\[[ xX]\]\s+)?)*)/,
            )?.[1] ?? ''
          const content = lineText.slice(prefix.length)
          const trailing = content.match(/\s*$/)?.[0] ?? ''
          const body = content.slice(0, content.length - trailing.length)
          const existing = body.match(existingRange)

          if (body) {
            const inner = existing ? existing[1] : body
            const next = open + inner + close
            editor.replaceRange(
              next,
              codemirror.Pos(from.line, prefix.length),
              codemirror.Pos(from.line, prefix.length + body.length),
            )
            editor.setCursor(
              codemirror.Pos(from.line, prefix.length + next.length),
            )
          } else {
            editor.replaceRange(
              open + close,
              codemirror.Pos(from.line, prefix.length),
              codemirror.Pos(from.line, prefix.length),
            )
            editor.setCursor(
              codemirror.Pos(from.line, prefix.length + open.length),
            )
          }
          editor.focus()
        },
      },
    }
  }

  const colorSwatch = (color: string) =>
    `<span class="bytemd-color-swatch" style="background-color:${color}"></span>`
  const fontColors = [
    '#e03131',
    '#f08c00',
    '#2f9e44',
    '#1971c2',
    '#7048e8',
    '#495057',
    '#000000',
  ]
  const bgColors = [
    '#fff3bf',
    '#d3f9d8',
    '#d0ebff',
    '#ffe3e3',
    '#f3d9fa',
    '#e9ecef',
  ]

  const leftActions: BytemdAction[] = [
    {
      title: locale.fontSize,
      group: 'style',
      icon: icons.FontSize,
      cheatsheet: `[size=20]${locale.textSample}[/size]`,
      handler: {
        type: 'dropdown',
        actions: [12, 14, 16, 18, 20, 24, 28, 32, 40, 48].map((size) =>
          rangeStyleAction('size', String(size), `${size}px`),
        ),
      },
    },
    {
      title: locale.fontColor,
      group: 'style',
      icon: icons.ColorCard,
      cheatsheet: `[color=#e03131]${locale.textSample}[/color]`,
      handler: {
        type: 'dropdown',
        actions: fontColors.map((color) =>
          rangeStyleAction('color', color, color, colorSwatch(color)),
        ),
      },
    },
    {
      title: locale.bgColor,
      group: 'style',
      icon: icons.HighLight,
      cheatsheet: `[bg=#fff3bf]${locale.textSample}[/bg]`,
      handler: {
        type: 'dropdown',
        actions: bgColors.map((color) =>
          rangeStyleAction('bg', color, color, colorSwatch(color)),
        ),
      },
    },
    {
      title: locale.bold,
      group: 'inline',
      icon: icons.TextBold,
      cheatsheet: `**${locale.boldText}**`,
      handler: {
        type: 'action',
        shortcut: getShortcutWithPrefix('B'),
        click({ wrapText, editor }) {
          wrapText('**')
          editor.focus()
        },
      },
    },
    {
      title: locale.italic,
      group: 'inline',
      icon: icons.TextItalic,
      cheatsheet: `*${locale.italicText}*`,
      handler: {
        type: 'action',
        shortcut: getShortcutWithPrefix('I'),
        click({ wrapText, editor }) {
          wrapText('*')
          editor.focus()
        },
      },
    },
    {
      title: locale.quote,
      group: 'inline',
      icon: icons.Quote,
      cheatsheet: `> ${locale.quotedText}`,
      handler: {
        type: 'action',
        click({ replaceLines, editor }) {
          replaceLines((line) => '> ' + line)
          editor.focus()
        },
      },
    },
    {
      title: locale.link,
      group: 'inline',
      icon: icons.LinkOne,
      cheatsheet: `[${locale.linkText}](url)`,
      handler: {
        type: 'action',
        shortcut: getShortcutWithPrefix('K'),
        click: insertLink('['),
      },
    },
    {
      title: locale.image,
      group: 'inline',
      icon: icons.Pic,
      cheatsheet: `![${locale.imageAlt}](url "${locale.imageTitle}")`,
      handler: {
        type: 'action',
        shortcut: getShortcutWithPrefix('I', true),
        click: uploadImages
          ? (context) => handleImageUpload(context, uploadImages)
          : insertLink('!['),
      },
    },
    {
      title: locale.code,
      group: 'inline',
      icon: icons.Code,
      cheatsheet: '`' + locale.codeText + '`',
      handler: {
        type: 'action',
        shortcut: getShortcutWithPrefix('K', true),
        click({ wrapText, editor }) {
          wrapText('`')
          editor.focus()
        },
      },
    },
    {
      title: locale.codeBlock,
      group: 'inline',
      icon: icons.CodeBrackets,
      cheatsheet: '```' + locale.codeLang + '↵',
      handler: {
        type: 'action',
        shortcut: getShortcutWithPrefix('C', true),
        click({ editor, appendBlock, codemirror }) {
          const pos = appendBlock('```js\n```')
          editor.setSelection(
            codemirror.Pos(pos.line, 3),
            codemirror.Pos(pos.line, 5),
          )
          editor.focus()
        },
      },
    },
    {
      // 无序/有序两个列表按钮收进一个下拉，节省工具栏横向空间
      title: locale.list,
      group: 'block',
      icon: icons.ListTwo,
      handler: {
        type: 'dropdown',
        actions: [
          {
            title: locale.ul,
            group: 'block',
            icon: icons.ListTwo,
            cheatsheet: `- ${locale.ulItem}`,
            handler: {
              type: 'action',
              shortcut: getShortcutWithPrefix('U', true),
              click({ replaceLines, editor }) {
                replaceLines((line) => '- ' + line)
                editor.focus()
              },
            },
          },
          {
            title: locale.ol,
            group: 'block',
            icon: icons.OrderedList,
            cheatsheet: `1. ${locale.olItem}`,
            handler: {
              type: 'action',
              shortcut: getShortcutWithPrefix('O', true),
              click({ replaceLines, editor }) {
                replaceLines((line, i) => `${i + 1}. ${line}`)
                editor.focus()
              },
            },
          },
        ],
      },
    },
    {
      title: locale.hr,
      group: 'block',
      icon: icons.DividingLine,
      cheatsheet: '---',
      handler: {
        type: 'action',
        click({ editor, appendBlock }) {
          appendBlock('---')
          editor.focus()
        },
      },
    },
    {
      title: locale.hrText,
      group: 'block',
      icon: icons.DividingLineOne,
      cheatsheet: `---${locale.hrTextSample}---`,
      handler: {
        type: 'action',
        click({ editor, appendBlock, codemirror }) {
          const text = locale.hrTextSample
          const { line } = appendBlock(`---${text}---`)
          editor.setSelection(
            codemirror.Pos(line, 3),
            codemirror.Pos(line, 3 + text.length),
          )
          editor.focus()
        },
      },
    },
  ]
  const rightActions: BytemdAction[] = []
  plugins.forEach(({ actions }) => {
    if (actions) {
      actions.forEach((action) => {
        if (!action.position || action.position !== 'right')
          leftActions.push(action)
        else rightActions.unshift(action)
      })
    }
  })
  // 魔改新增：提示块（五种直出）/ 手风琴 / 拼音 / 时间线；
  // 放在插件动作之后，保证自定义功能集中在工具栏末尾
  const calloutActions = [
    { key: 'default', label: locale.calloutDefault, color: '#409eff' },
    { key: 'success', label: locale.calloutSuccess, color: '#67c23a' },
    { key: 'warning', label: locale.calloutWarning, color: '#e6a23c' },
    { key: 'info', label: locale.calloutInfo, color: '#909399' },
    { key: 'danger', label: locale.calloutDanger, color: '#f56c6c' },
  ].map(({ key, label, color }): BytemdAction => ({
    title: label,
    group: 'custom',
    icon: `<span class="bytemd-callout-dot" style="background-color:${color}"></span>`,
    cheatsheet: `>[${key}] ${label}`,
    handler: {
      type: 'action',
      click(ctx: BytemdEditorContext) {
        const { editor } = ctx
        const pos = editor.getCursor()
        const lineText = editor.getLine(pos.line) ?? ''
        const prefix = lineText.trim() === '' ? '' : '\n'
        editor.replaceSelection(`${prefix}>[${key}] `)
        editor.focus()
      },
    },
  }))

  leftActions.push(
    {
      // 五个彩色提示块收进一个下拉，节省工具栏横向空间（移动端尤其明显）
      title: locale.callout,
      group: 'custom',
      icon: `<span class="bytemd-callout-dot" style="background-color:#409eff"></span>`,
      handler: {
        type: 'dropdown',
        actions: calloutActions,
      },
    },
    {
      title: locale.accordion,
      group: 'custom',
      icon: icons.ClickToFold,
      cheatsheet: '+++ 标题↵内容↵+++',
      handler: {
        type: 'action',
        click({ editor, appendBlock, codemirror }) {
          const { line } = appendBlock('+++ 标题\n内容\n+++')
          editor.setSelection(codemirror.Pos(line, 4), codemirror.Pos(line, 6))
          editor.focus()
        },
      },
    },
    {
      title: locale.pinyin,
      group: 'custom',
      icon: icons.Translate,
      cheatsheet: '{汉字|Han Zi}',
      handler: {
        type: 'action',
        click({ editor, codemirror }) {
          const selected = editor.getSelection()
          const from = editor.getCursor('from')
          const pinyin = 'Han Zi'

          if (selected && !selected.includes('\n')) {
            editor.replaceSelection(`{${selected}|${pinyin}}`)
            const start = codemirror.Pos(
              from.line,
              from.ch + selected.length + 2,
            )
            editor.setSelection(
              start,
              codemirror.Pos(start.line, start.ch + pinyin.length),
            )
          } else {
            editor.setCursor(from)
            editor.replaceSelection('{汉字|Han Zi}')
            const start = codemirror.Pos(from.line, from.ch + 1)
            editor.setSelection(start, codemirror.Pos(start.line, start.ch + 2))
          }
          editor.focus()
        },
      },
    },
    {
      title: locale.timeline,
      group: 'custom',
      icon: icons.VerticalTimeline,
      cheatsheet: '::: timeline 标题↵:: [done] 2024-01-01 事项↵:::',
      handler: {
        type: 'action',
        click({ editor, appendBlock, codemirror }) {
          const { line } = appendBlock(
            '::: timeline 时间线\n:: [done] 2024-01-01 事项\n:::',
          )
          editor.setSelection(
            codemirror.Pos(line, 13),
            codemirror.Pos(line, 16),
          )
          editor.focus()
        },
      },
    },
  )
  return {
    leftActions,
    rightActions,
  }
}
