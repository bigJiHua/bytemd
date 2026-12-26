import en from '../locales/en.json'
import { Editor as EditorCompat } from '../src'
import { createCodeMirror } from '../src/editor'
import Editor from '../src/editor.svelte'
import type { EditorProps } from '../src/types'
import { act, cleanup, fireEvent, render } from '@testing-library/svelte'
import type { Editor as CodeMirrorEditor } from 'codemirror'
import selectFiles from 'select-files'

vi.mock('select-files', () => ({ default: vi.fn() }))

beforeEach(() => {
  vi.spyOn(window, 'focus').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.mocked(selectFiles).mockReset()
})

async function mount(props: Partial<EditorProps> = {}) {
  const mounted = render(Editor, { value: 'abc', ...props })
  await act()
  const wrapper = mounted.container.querySelector(
    '.CodeMirror',
  ) as HTMLElement & {
    CodeMirror: CodeMirrorEditor
  }
  return { ...mounted, editor: wrapper.CodeMirror }
}

function shortcut(editor: CodeMirrorEditor, key: string, shiftKey = false) {
  const keyCode = key.charCodeAt(0)
  editor.getInputField().dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      code: 'Key' + key,
      keyCode,
      which: keyCode,
      ctrlKey: true,
      shiftKey,
      bubbles: true,
      cancelable: true,
    }),
  )
}

const image = new File(['image'], 'pic.png', { type: 'image/png' })
const images = [{ url: '/pic.png' }]

function sendFiles(
  editor: CodeMirrorEditor,
  type: 'paste' | 'drop' = 'paste',
  files?: File[],
  receiver?: HTMLElement,
) {
  const event = new MouseEvent(type, { cancelable: true, bubbles: true })
  Object.defineProperty(
    event,
    type === 'paste' ? 'clipboardData' : 'dataTransfer',
    {
      value: {
        getData: () => '',
        ...(files
          ? { files }
          : { items: [{ type: image.type, getAsFile: () => image }] }),
      },
    },
  )
  const target =
    receiver ??
    (type === 'paste' ? editor.getInputField() : editor.getScrollerElement())
  target.dispatchEvent(event)
  return event
}

function deferred<Result>() {
  let resolve!: (result: Result) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<Result>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

test('a host replacement clears undo and redo before observers can undo it', async () => {
  const { editor, rerender } = await mount()
  editor.replaceRange('!', { line: 0, ch: 3 })
  editor.replaceRange('?', { line: 0, ch: 4 })
  editor.undo()
  expect(editor.historySize()).toEqual({ undo: 1, redo: 1 })
  const histories: ReturnType<typeof editor.historySize>[] = []
  editor.on('change', () => histories.push(editor.historySize()))
  await rerender({ value: 'DOCUMENT_B' })
  expect(histories).toEqual([{ undo: 0, redo: 0 }])
  editor.undo()
  editor.redo()
  expect(editor.getValue()).toBe('DOCUMENT_B')
  editor.replaceRange('!', { line: 0, ch: 0 })
  editor.undo()
  expect(editor.getValue()).toBe('DOCUMENT_B')
})

test.each(['switch', 'replace', 'lock', 'echo'])(
  'textarea composition belongs to its original document: %s',
  async (transition) => {
    const { editor, rerender } = await mount({ documentId: 'a' })
    const field = editor.getInputField()
    editor.focus()
    editor.setCursor({ line: 0, ch: 3 })
    field.dispatchEvent(new CompositionEvent('compositionstart'))
    field.value = '拼'
    field.dispatchEvent(new Event('input'))
    expect(editor.getValue()).toBe('abc拼')
    const value = transition === 'replace' ? 'XYZ' : editor.getValue()
    const documentId = transition === 'switch' ? 'b' : 'a'
    await rerender({ value, documentId })
    if (transition === 'lock') {
      await rerender({ editorConfig: { readOnly: true } })
      await rerender({ editorConfig: { readOnly: false } })
    }
    expect(editor.hasFocus()).toBe(true)
    expect(field.value).toBe(transition === 'echo' ? '拼' : '')
    field.value = ''
    field.dispatchEvent(new CompositionEvent('compositionend'))
    const expected = transition === 'echo' ? 'abc' : value
    expect(editor.getValue()).toBe(expected)
    if (transition === 'switch' || transition === 'replace') {
      expect(editor.historySize()).toEqual({ undo: 0, redo: 0 })
    }
    editor.setCursor({ line: 0, ch: expected.length })
    field.value = 'Z'
    field.dispatchEvent(new Event('input'))
    expect(editor.getValue()).toBe(expected + 'Z')
  },
)

test.each([
  'switch',
  'lock',
  'compose-switch',
  'compose-lock',
  'compose-cancel',
  'control',
])(
  'a pending contenteditable DOM read respects a document boundary: %s',
  async (transition) => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(600)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200)
    const { editor, rerender } = await mount({
      documentId: 'a',
      editorConfig: { inputStyle: 'contenteditable' },
    })
    const field = editor.getInputField()
    expect(field.textContent).toBe('abc')
    const changes: string[] = []
    editor.on('change', () => changes.push(editor.getValue()))
    vi.useFakeTimers()
    try {
      const composing = transition.startsWith('compose-')
      if (composing)
        field.dispatchEvent(new CompositionEvent('compositionstart'))
      const text = document
        .createTreeWalker(field, NodeFilter.SHOW_TEXT)
        .nextNode()!
      text.nodeValue = 'abcQ'
      field.dispatchEvent(new Event('input', { bubbles: true }))
      expect(editor.getValue()).toBe('abc')
      if (transition.endsWith('switch')) await rerender({ documentId: 'b' })
      if (transition.endsWith('lock')) {
        editor.setOption('readOnly', true)
        editor.setOption('readOnly', false)
      }
      if (transition === 'compose-cancel') {
        text.nodeValue = 'abc'
        field.dispatchEvent(new CompositionEvent('compositionend'))
      } else if (composing) {
        field.dispatchEvent(
          new CompositionEvent('compositionend', { data: 'Q' }),
        )
      }
      await vi.advanceTimersByTimeAsync(100)
      const expected = transition === 'control' ? 'abcQ' : 'abc'
      expect(editor.getValue()).toBe(expected)
      expect(field.textContent).toBe(expected)
      expect(changes).toEqual(transition === 'control' ? ['abcQ'] : [])
      expect(editor.historySize().undo).toBe(changes.length)
      const next = document
        .createTreeWalker(field, NodeFilter.SHOW_TEXT)
        .nextNode()!
      next.nodeValue = expected + 'Z'
      field.dispatchEvent(new Event('input', { bubbles: true }))
      await vi.advanceTimersByTimeAsync(100)
      expect(editor.getValue()).toBe(expected + 'Z')
    } finally {
      vi.useRealTimers()
    }
  },
)

test('destroying a contenteditable editor cancels its pending DOM read', async () => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200)
  const { editor, unmount } = await mount({
    editorConfig: { inputStyle: 'contenteditable' },
  })
  const field = editor.getInputField()
  const changes = vi.fn()
  editor.on('change', changes)
  vi.useFakeTimers()
  try {
    const text = document
      .createTreeWalker(field, NodeFilter.SHOW_TEXT)
      .nextNode()!
    text.nodeValue = 'abcQ'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    unmount()
    await vi.advanceTimersByTimeAsync(100)
    expect(editor.getValue()).toBe('abc')
    expect(changes).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})

test.each(['textarea', 'contenteditable'] as const)(
  'uploads wait for a %s composition to commit, cancel or be discarded',
  async (inputStyle) => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(600)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200)
    for (const outcome of ['commit', 'cancel', 'switch', 'lock', 'destroy']) {
      const pending = deferred<typeof images>()
      const { editor, rerender, unmount } = await mount({
        documentId: 'a',
        editorConfig: { inputStyle },
        uploadImages: () => pending.promise,
      })
      const field = editor.getInputField()
      editor.focus()
      editor.setCursor({ line: 0, ch: 3 })
      sendFiles(editor)
      const write = (text: string) => {
        if (inputStyle === 'textarea') field.value = text
        else {
          const node = document
            .createTreeWalker(field, NodeFilter.SHOW_TEXT)
            .nextNode()!
          node.nodeValue = 'abc' + text
        }
        field.dispatchEvent(new Event('input', { bubbles: true }))
      }
      field.dispatchEvent(new CompositionEvent('compositionstart'))
      write('拼')
      const original = editor.getValue()
      pending.resolve(images)
      await act()
      expect(editor.getValue()).toBe(original)
      expect(editor.somethingSelected()).toBe(false)
      if (outcome === 'switch')
        await rerender({ documentId: 'b', value: 'next' })
      else if (outcome === 'lock') {
        editor.setOption('readOnly', true)
        editor.setOption('readOnly', false)
      } else if (outcome === 'destroy') unmount()
      else write(outcome === 'commit' ? '拼音' : '')
      field.dispatchEvent(
        new CompositionEvent('compositionend', {
          data: outcome === 'commit' ? '拼音' : '',
        }),
      )
      await act()
      if (outcome === 'commit' || outcome === 'cancel') {
        const value = outcome === 'commit' ? 'abc拼音' : 'abc'
        await vi.waitFor(() =>
          expect(editor.getValue()).toBe(value + '\n\n![pic.png](</pic.png>)'),
        )
        expect(editor.getSelection()).toBe('![pic.png](</pic.png>)')
        editor.undo()
        expect(editor.getValue()).toBe(value)
      } else {
        expect(editor.getValue()).toBe(outcome === 'switch' ? 'next' : original)
      }
      if (outcome !== 'destroy') unmount()
    }
  },
)

test.each(['upload', 'drop', 'shortcut', 'toolbar', 'tool'])(
  '%s preserves an unread contenteditable edit as a separate undo step',
  async (command) => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(900)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200)
    const pending = deferred<typeof images>()
    const { editor, container, getByRole } = await mount({
      editorConfig: { inputStyle: 'contenteditable' },
      uploadImages: () => pending.promise,
    })
    const field = editor.getInputField()
    editor.setCursor({ line: 0, ch: 3 })
    if (command === 'upload') sendFiles(editor)
    if (command === 'tool')
      await fireEvent.click(getByRole('button', { name: en.tool }))
    vi.spyOn(editor, 'coordsChar').mockReturnValue({ line: 0, ch: 1 })
    const dropped = command === 'drop' ? dropTextFile(editor) : undefined
    const node = document
      .createTreeWalker(field, NodeFilter.SHOW_TEXT)
      .nextNode()!
    node.nodeValue = 'abcQ'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    expect(editor.getValue()).toBe('abc')
    if (command === 'upload') pending.resolve(images)
    if (command === 'shortcut') shortcut(editor, 'K')
    if (command === 'toolbar') getByRole('button', { name: en.link }).click()
    if (command === 'tool') {
      const link = Array.from(
        container.querySelectorAll('.bytemd-tool-row'),
      ).find(
        (row) =>
          row.querySelector('.bytemd-help-title')?.textContent === en.link,
      )
      link!.querySelector<HTMLButtonElement>('.bytemd-tool-use')!.click()
    }
    await dropped
    await act()
    await vi.waitFor(() =>
      expect(editor.getValue()).toBe(
        command === 'upload'
          ? 'abcQ\n\n![pic.png](</pic.png>)'
          : command === 'drop'
            ? 'aold\ntextbcQ'
            : '[abcQ](url)',
      ),
    )
    editor.undo()
    expect(editor.getValue()).toBe('abcQ')
    editor.undo()
    expect(editor.getValue()).toBe('abc')
  },
)

test('an ordinary controlled echo preserves history and pending uploads', async () => {
  const pending = deferred<typeof images>()
  const { editor, rerender } = await mount({
    uploadImages: () => pending.promise,
  })
  expect(sendFiles(editor).defaultPrevented).toBe(true)
  editor.replaceRange('!', { line: 0, ch: 3 })
  await rerender({ value: editor.getValue() })
  pending.resolve(images)
  await act()
  expect(editor.getValue()).toBe('abc!\n\n![pic.png](</pic.png>)')
  editor.undo()
  expect(editor.getValue()).toBe('abc!')
  editor.undo()
  expect(editor.getValue()).toBe('abc')
})

test.each([
  { value: 'next' },
  { documentId: 'other', value: 'abc' },
  { editorConfig: { readOnly: true } },
  { uploadImages: undefined },
])('a host update in the upload completion turn wins: %j', async (props) => {
  const target = document.body.appendChild(document.createElement('div'))
  const pending = deferred<typeof images>()
  const uploadImages = vi.fn(() => pending.promise)
  const instance = new EditorCompat({
    target,
    props: { value: 'abc', documentId: 'original', uploadImages },
  })
  const changed: string[] = []
  instance.$on('change', ({ detail }) => {
    changed.push(detail.value)
    instance.$set({ value: detail.value })
  })
  try {
    await act()
    const wrapper = target.querySelector('.CodeMirror') as HTMLElement & {
      CodeMirror: CodeMirrorEditor
    }
    const editor = wrapper.CodeMirror
    sendFiles(editor)
    expect(uploadImages).toHaveBeenCalledTimes(1)
    pending.resolve(images)
    instance.$set(props)
    await act()
    expect(changed).toEqual(props.value === 'next' ? ['next'] : [])
    expect(editor.getValue()).toBe(props.value ?? 'abc')
    expect(editor.historySize()).toEqual({ undo: 0, redo: 0 })
  } finally {
    instance.$destroy()
    target.remove()
  }
})

test.each(['paste', 'drop'] as const)(
  'a late %s cannot change a replacement, even after switching back',
  async (type) => {
    const pending = deferred<typeof images>()
    const uploadImages = vi.fn(() => pending.promise)
    const { editor, rerender } = await mount({ uploadImages })
    expect(sendFiles(editor, type).defaultPrevented).toBe(true)
    expect(uploadImages).toHaveBeenCalledWith([image])
    await rerender({ value: 'DOCUMENT_B' })
    await rerender({ value: 'abc' })
    editor.setSelection({ line: 0, ch: 3 }, { line: 0, ch: 1 })
    const focus = vi.spyOn(editor, 'focus')
    pending.resolve(images)
    await act()
    expect(editor.getValue()).toBe('abc')
    expect(editor.getSelection()).toBe('bc')
    expect(focus).not.toHaveBeenCalled()
    expect(editor.historySize().undo).toBe(0)
  },
)

test('concurrent uploads in one document commit in completion order, one undo each', async () => {
  const first = deferred<typeof images>()
  const second = deferred<typeof images>()
  const uploadImages = vi
    .fn(() => second.promise)
    .mockReturnValueOnce(first.promise)
  const { editor, rerender } = await mount({ uploadImages })
  sendFiles(editor)
  sendFiles(editor, 'drop')
  second.resolve([{ url: '/second' }])
  await act()
  const afterSecond = 'abc\n\n![pic.png](</second>)'
  expect(editor.getValue()).toBe(afterSecond)
  await rerender({ value: afterSecond })
  first.resolve([{ url: '/first' }])
  await act()
  expect(editor.getValue()).toBe(afterSecond + '\n\n![pic.png](</first>)')
  editor.undo()
  expect(editor.getValue()).toBe(afterSecond)
  editor.undo()
  expect(editor.getValue()).toBe('abc')
})

test.each(['textarea', 'contenteditable'] as const)(
  'uploads on either side of %s compositionend commit in completion order',
  async (inputStyle) => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(600)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200)
    const first = deferred<typeof images>()
    const second = deferred<typeof images>()
    const { editor } = await mount({
      editorConfig: { inputStyle },
      uploadImages: vi
        .fn(() => second.promise)
        .mockReturnValueOnce(first.promise),
    })
    const field = editor.getInputField()
    editor.focus()
    editor.setCursor({ line: 0, ch: 3 })
    sendFiles(editor)
    sendFiles(editor)
    field.dispatchEvent(new CompositionEvent('compositionstart'))
    if (inputStyle === 'textarea') field.value = '字'
    else
      document
        .createTreeWalker(field, NodeFilter.SHOW_TEXT)
        .nextNode()!.nodeValue = 'abc字'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    second.resolve([{ url: '/second' }])
    await act()
    expect(editor.getValue()).not.toContain('![')
    first.resolve([{ url: '/first' }])
    field.dispatchEvent(new CompositionEvent('compositionend', { data: '字' }))
    const addedSecond = 'abc字\n\n![pic.png](</second>)'
    await vi.waitFor(() =>
      expect(editor.getValue()).toBe(addedSecond + '\n\n![pic.png](</first>)'),
    )
    editor.undo()
    expect(editor.getValue()).toBe(addedSecond)
    editor.undo()
    expect(editor.getValue()).toBe('abc字')
  },
)

test.each(['abc', 'abc\r\n\r\nnext'])(
  'a multi-image upload honors CRLF and undoes in one step for %j',
  async (value) => {
    const { editor } = await mount({
      value,
      editorConfig: { lineSeparator: '\r\n' },
      uploadImages: async () => [
        { url: '/first', alt: 'a\rb' },
        { url: '/second', alt: 'second' },
      ],
    })
    sendFiles(editor, 'paste', [image, image])
    await act()
    const block = '![a b](</first>)\r\n\r\n![second](</second>)'
    const suffix = value === 'abc' ? '' : '\r\nnext'
    expect(editor.getValue()).toBe('abc\r\n\r\n' + block + suffix)
    expect(editor.getSelection()).toBe(block)
    editor.undo()
    expect(editor.getValue()).toBe(value)
    expect(editor.historySize()).toEqual({ undo: 0, redo: 1 })
  },
)

test('a failed upload from the previous document does not affect a new upload', async () => {
  const stale = deferred<typeof images>()
  const uploadImages = vi
    .fn(async () => images)
    .mockReturnValueOnce(stale.promise)
  const { editor, rerender } = await mount({ documentId: 'A', uploadImages })
  sendFiles(editor)
  await rerender({ documentId: 'B', value: 'new' })
  sendFiles(editor)
  await act()
  expect(editor.getValue()).toBe('new\n\n![pic.png](</pic.png>)')
  const report = vi.spyOn(console, 'error').mockImplementation(() => {})
  stale.reject(new Error('old document'))
  await act()
  expect(report).not.toHaveBeenCalled()
  expect(editor.historySize()).toEqual({ undo: 1, redo: 0 })
  editor.undo()
  expect(editor.getValue()).toBe('new')
})

test.each(['setValue', 'swapDoc'] as const)(
  'CodeMirror %s invalidates an outstanding upload',
  async (method) => {
    const pending = deferred<typeof images>()
    const { editor } = await mount({ uploadImages: () => pending.promise })
    sendFiles(editor)
    if (method === 'setValue') editor.setValue('new')
    else editor.swapDoc(new (createCodeMirror().Doc)('new'))
    pending.resolve(images)
    await act()
    expect(editor.getValue()).toBe('new')
  },
)

test.each(['replace', 'remove', 'readOnly', 'destroy'] as const)(
  '%s invalidates both pending uploads and open file pickers',
  async (transition) => {
    const pending = deferred<typeof images>()
    const picker = deferred<FileList>()
    vi.mocked(selectFiles).mockReturnValueOnce(picker.promise)
    const uploadImages = vi.fn(() => pending.promise)
    const { editor, rerender, unmount } = await mount({ uploadImages })
    sendFiles(editor)
    shortcut(editor, 'I', true)
    expect(selectFiles).toHaveBeenCalledTimes(1)
    if (transition === 'destroy') unmount()
    else if (transition === 'readOnly') {
      await rerender({ editorConfig: { readOnly: 'nocursor' } })
      await rerender({ editorConfig: undefined })
    } else {
      await rerender({
        uploadImages: transition === 'remove' ? undefined : async () => images,
      })
      await rerender({ uploadImages })
    }
    picker.resolve([image] as unknown as FileList)
    pending.resolve(images)
    await act()
    expect(uploadImages).toHaveBeenCalledTimes(1)
    expect(editor.getValue()).toBe('abc')
    expect(editor.historySize()).toEqual({ undo: 0, redo: 0 })
  },
)

test('an ignored widget owns its image and text file drops', async () => {
  const uploadImages = vi.fn(async () => images)
  const { editor } = await mount({ uploadImages })
  const widget = document.createElement('div')
  widget.setAttribute('cm-ignore-events', 'true')
  editor.getScrollerElement().appendChild(widget)
  const read = vi.spyOn(FileReader.prototype, 'readAsText')
  const text = new File(['abc'], 'note.txt', { type: 'text/plain' })
  for (const file of [image, text]) {
    expect(sendFiles(editor, 'drop', [file], widget).defaultPrevented).toBe(
      false,
    )
  }
  await act()
  expect(uploadImages).not.toHaveBeenCalled()
  expect(read).not.toHaveBeenCalled()
  expect(editor.getValue()).toBe('abc')
})

test('file-only SVG drops never insert the source; failed uploads keep the selection', async () => {
  const svg = new File(['<svg/>'], 'icon.svg', { type: 'image/svg+xml' })
  const error = new Error('upload failed')
  const report = vi.spyOn(console, 'error').mockImplementation(() => {})
  const uploadImages = vi
    .fn(async () => [{ url: '/icon.svg' }])
    .mockRejectedValueOnce(error)
    .mockResolvedValueOnce([])
  const { editor } = await mount({ uploadImages })
  editor.setSelection({ line: 0, ch: 3 }, { line: 0, ch: 1 })
  for (const type of ['paste', 'drop'] as const) {
    expect(sendFiles(editor, type, [svg]).defaultPrevented).toBe(true)
    await act()
    expect(editor.getSelection()).toBe('bc')
    expect(editor.getValue()).toBe('abc')
    expect(editor.historySize().undo).toBe(0)
  }
  expect(report).toHaveBeenCalledWith(error)
  expect(sendFiles(editor, 'drop', [svg]).defaultPrevented).toBe(true)
  await act()
  expect(uploadImages).toHaveBeenCalledTimes(3)
  expect(editor.getValue()).toBe('abc\n\n![icon.svg](</icon.svg>)')
  editor.undo()
  expect(editor.getValue()).toBe('abc')
})

function dropTextFile(editor: CodeMirrorEditor) {
  const read = vi.spyOn(FileReader.prototype, 'readAsText')
  const file = new File(['old\r\ntext'], 'old.md', { type: 'text/markdown' })
  const dropped = sendFiles(editor, 'drop', [file])
  expect(dropped.defaultPrevented).toBe(true)
  expect(read).toHaveBeenCalledTimes(1)
  return new Promise<void>((resolve) => {
    read.mock.contexts[0].addEventListener('loadend', () => resolve())
  })
}

test.each(['replace', 'readOnly', 'destroy'] as const)(
  '%s discards text file reads in progress',
  async (transition) => {
    const { editor, rerender, unmount } = await mount()
    const finished = dropTextFile(editor)
    if (transition === 'replace') await rerender({ value: 'DOCUMENT_B' })
    else if (transition === 'readOnly') {
      editor.setOption('readOnly', true)
      editor.setOption('readOnly', false)
    } else unmount()
    await finished
    await act()
    expect(editor.getValue()).toBe(
      transition === 'replace' ? 'DOCUMENT_B' : 'abc',
    )
    expect(editor.historySize()).toEqual({ undo: 0, redo: 0 })
  },
)

test('a rejected file drop does not move the selection or replace text', async () => {
  const { editor } = await mount()
  editor.setSelection({ line: 0, ch: 3 }, { line: 0, ch: 1 })
  editor.on('beforeChange', (_, change) => change.cancel())
  await dropTextFile(editor)
  await act()
  expect(editor.getSelection()).toBe('bc')
  expect(editor.getValue()).toBe('abc')
  expect(editor.historySize()).toEqual({ undo: 0, redo: 0 })
})

test('text file drops honor type filters, skip binary data and undo as one insertion', async () => {
  const { editor } = await mount({
    editorConfig: { allowDropFileTypes: ['text/plain'] },
  })
  vi.spyOn(editor, 'coordsChar').mockReturnValue({ line: 0, ch: 1 })
  const files = [
    new File(['first\r\nline'], '1.txt', { type: 'text/plain' }),
    new File(['ignored'], '2.html', { type: 'text/html' }),
    new File(['\x00\x00'], '3.txt', { type: 'text/plain' }),
    new File(['last'], '4.txt', { type: 'text/plain' }),
  ]
  const changed = new Promise<string | undefined>((resolve) => {
    editor.on('change', (_, change) => resolve(change.origin))
  })
  expect(sendFiles(editor, 'drop', files).defaultPrevented).toBe(true)
  expect(await changed).toBe('paste')
  expect(editor.getValue()).toBe('afirst\nline\nlastbc')
  expect(editor.getSelection()).toBe('first\nline\nlast')
  editor.undo()
  expect(editor.getValue()).toBe('abc')
  expect(editor.historySize()).toEqual({ undo: 0, redo: 1 })
})

test('dropped text uses the document separator even with mixed line endings', async () => {
  const { editor } = await mount({ editorConfig: { lineSeparator: '\r\n' } })
  vi.spyOn(editor, 'coordsChar').mockReturnValue({ line: 0, ch: 1 })
  const file = new File(['one\ntwo\rthree\r\nfour'], 'text.md', {
    type: 'text/plain',
  })
  const changed = new Promise<void>((resolve) => {
    editor.on('change', () => resolve())
  })
  sendFiles(editor, 'drop', [file])
  await changed
  const text = 'one\r\ntwo\r\nthree\r\nfour'
  expect(editor.getValue()).toBe('a' + text + 'bc')
  expect(editor.getSelection()).toBe(text)
  expect(editor.lineCount()).toBe(4)
  editor.undo()
  expect(editor.getValue()).toBe('abc')
})

test('documentId separates documents with identical text and no change event', async () => {
  const pending = deferred<typeof images>()
  const { editor, rerender } = await mount({
    documentId: 0,
    uploadImages: () => pending.promise,
  })
  editor.replaceRange('!', { line: 0, ch: 3 })
  await rerender({ value: 'abc!' })
  sendFiles(editor)
  const change = vi.fn()
  editor.on('change', change)
  await rerender({ documentId: 1 })
  pending.resolve(images)
  await act()
  editor.undo()
  expect(editor.getValue()).toBe('abc!')
  expect(change).not.toHaveBeenCalled()
})

test('a file picker opened in another document never starts an upload', async () => {
  const picker = deferred<FileList>()
  vi.mocked(selectFiles).mockReturnValueOnce(picker.promise)
  const uploadImages = vi.fn(async () => images)
  const { editor, rerender } = await mount({ uploadImages })
  shortcut(editor, 'I', true)
  expect(selectFiles).toHaveBeenCalledTimes(1)
  await rerender({ value: 'DOCUMENT_B' })
  picker.resolve([image] as unknown as FileList)
  await act()
  expect(uploadImages).not.toHaveBeenCalled()
  expect(editor.getValue()).toBe('DOCUMENT_B')
})

test('a picker returning in the same turn as a document switch never calls the old uploader', async () => {
  const picker = deferred<FileList>()
  vi.mocked(selectFiles).mockReturnValueOnce(picker.promise)
  const uploadImages = vi.fn(async () => images)
  const { editor, rerender } = await mount({ uploadImages })
  shortcut(editor, 'I', true)
  picker.resolve([image] as unknown as FileList)
  await rerender({ documentId: 'other' })
  await act()
  expect(uploadImages).not.toHaveBeenCalled()
  expect(editor.getValue()).toBe('abc')
})

test('rejected insertions cannot select nearby text as a URL or image', async () => {
  const { editor } = await mount({
    value: 'abc---url\n\nkeep',
    uploadImages: async () => images,
  })
  editor.setSelection({ line: 0, ch: 3 }, { line: 0, ch: 0 })
  editor.on('beforeChange', (_, change) => change.cancel())
  shortcut(editor, 'K')
  expect(editor.getSelection()).toBe('abc')
  sendFiles(editor)
  await act()
  expect(editor.getSelection()).toBe('abc')
  expect(editor.getValue()).toBe('abc---url\n\nkeep')
  expect(editor.historySize()).toEqual({ undo: 0, redo: 0 })
})

test('a shortened image insertion cannot select original lines or steal focus', async () => {
  const value = 'abc\n\nkeep\nnext\nmore'
  const { editor } = await mount({
    value,
    uploadImages: async () => [{ url: '/one' }, { url: '/two' }],
  })
  const focus = vi.spyOn(editor, 'focus')
  editor.on('beforeChange', (_, change) => {
    change.update?.(change.from, change.to, ['', 'rewritten'])
  })
  sendFiles(editor, 'paste', [image, image])
  await act()
  expect(editor.getValue()).toBe('abc\n\nrewritten\nkeep\nnext\nmore')
  expect(editor.getSelection()).toBe('')
  expect(focus).not.toHaveBeenCalled()
  editor.undo()
  expect(editor.getValue()).toBe(value)
})

test('a rewritten link cannot select a matching url in the following text', async () => {
  const { editor } = await mount({ value: 'abc-----url' })
  editor.setSelection({ line: 0, ch: 3 }, { line: 0, ch: 0 })
  editor.on('beforeChange', (_, change) => {
    change.update?.(change.from, change.to, ['x'])
  })
  shortcut(editor, 'K')
  expect(editor.getValue()).toBe('x-----url')
  expect(editor.getSelection()).toBe('')
})

test.each(['\r\n', '\r'])(
  'headings preserve line boundaries with separator %j and undo in one step',
  async (lineSeparator) => {
    const value = ['abc', 'def', 'keep'].join(lineSeparator)
    const mounted = await mount({ value, editorConfig: { lineSeparator } })
    const { editor } = mounted
    editor.setSelection({ line: 1, ch: 3 }, { line: 0, ch: 0 })
    await fireEvent.click(mounted.getByRole('button', { name: en.tool }))
    const title = mounted.getByText(en.headingText, {
      selector: '.bytemd-help-title',
    })
    await fireEvent.click(
      title.closest('.bytemd-tool-row')!.querySelector('.bytemd-tool-use')!,
    )
    const heading = ['# abc', '# def'].join(lineSeparator)
    expect(editor.getValue()).toBe(heading + lineSeparator + 'keep')
    expect(editor.lineCount()).toBe(3)
    expect(editor.getSelection()).toBe(heading)
    editor.undo()
    expect(editor.getValue()).toBe(value)
  },
)

test('the shortcut follows upload replacement and removal without remounting effects', async () => {
  vi.mocked(selectFiles).mockResolvedValue([image] as unknown as FileList)
  const first = vi.fn(async () => images)
  const second = vi.fn(async () => [])
  const editorEffect = vi.fn()
  const { editor, rerender } = await mount({
    uploadImages: first,
    plugins: [{ editorEffect }],
  })
  await rerender({ uploadImages: second })
  shortcut(editor, 'I', true)
  await act()
  expect(second).toHaveBeenCalledTimes(1)
  expect(first).not.toHaveBeenCalled()
  await rerender({ uploadImages: undefined })
  shortcut(editor, 'I', true)
  await act()
  expect(selectFiles).toHaveBeenCalledTimes(1)
  expect(editor.getValue()).toBe('![abc](url)')
  expect(editorEffect).toHaveBeenCalledTimes(1)
})

test.each([true, 'nocursor'] as const)(
  'readOnly=%s blocks image input and commands but allows host updates and navigation',
  async (readOnly) => {
    const uploadImages = vi.fn(async () => images)
    const click = vi.fn()
    const mounted = await mount({
      editorConfig: { readOnly },
      uploadImages,
      plugins: [
        {
          actions: [
            {
              title: 'Right',
              position: 'right',
              handler: { type: 'action', click },
            },
            {
              title: 'Left',
              handler: { type: 'action', click, shortcut: 'Ctrl-E' },
            },
          ],
        },
      ],
    })
    const { editor } = mounted
    shortcut(editor, 'E')
    shortcut(editor, 'I', true)
    sendFiles(editor)
    sendFiles(editor, 'drop')
    // Read-only removes the editing buttons instead of leaving them clickable.
    for (const name of [en.bold, 'Left', 'Right']) {
      expect(mounted.queryByRole('button', { name })).toBeNull()
    }
    await fireEvent.click(mounted.getByRole('button', { name: en.tool }))
    expect(
      mounted.container.querySelector('.bytemd-tool.bytemd-hidden'),
    ).toBeNull()
    const buttons =
      mounted.container.querySelectorAll<HTMLButtonElement>('.bytemd-tool-use')
    expect(buttons.length).toBeGreaterThan(0)
    buttons.forEach((button) => {
      expect(button.disabled).toBe(true)
      button.click()
    })
    await act()
    expect(editor.getValue()).toBe('abc')
    expect(click).not.toHaveBeenCalled()
    expect(uploadImages).not.toHaveBeenCalled()
    expect(selectFiles).not.toHaveBeenCalled()
    await mounted.rerender({ value: 'from host' })
    expect(editor.isReadOnly()).toBe(true)
    expect(editor.getValue()).toBe('from host')
    await mounted.rerender({ editorConfig: { readOnly: false } })
    expect(buttons[0].disabled).toBe(false)
    await fireEvent.click(mounted.getByRole('button', { name: 'Right' }))
    expect(click).toHaveBeenCalledTimes(1)
  },
)

test('nested plugin shortcuts respect read-only changes and resume without duplicates', async () => {
  const click = vi.fn()
  const { editor, rerender } = await mount({
    plugins: [
      {
        actions: [
          {
            title: 'Group',
            handler: {
              type: 'dropdown',
              actions: [
                {
                  title: 'Child',
                  handler: { type: 'action', click, shortcut: 'Ctrl-E' },
                },
              ],
            },
          },
        ],
      },
    ],
  })
  shortcut(editor, 'E')
  expect(click).toHaveBeenCalledTimes(1)
  await rerender({ editorConfig: { readOnly: true } })
  shortcut(editor, 'E')
  expect(click).toHaveBeenCalledTimes(1)
  await rerender({ editorConfig: undefined })
  shortcut(editor, 'E')
  expect(click).toHaveBeenCalledTimes(2)
})

test('a read-only interval invalidates pending uploads without changing other editors', async () => {
  const pending = deferred<typeof images>()
  const uploadImages = () => pending.promise
  const first = await mount({ uploadImages })
  const peer = await mount({ uploadImages })
  sendFiles(first.editor)
  sendFiles(peer.editor)
  first.editor.setOption('readOnly', true)
  first.editor.setOption('readOnly', false)
  pending.resolve(images)
  await act()
  expect(first.editor.getValue()).toBe('abc')
  expect(peer.editor.getValue()).toBe('abc\n\n![pic.png](</pic.png>)')
})

test.each([
  ['K', false, '['],
  ['I', true, '!['],
] as const)(
  '%s selects only the destination, not the label or adjacent text',
  async (key, shift, prefix) => {
    for (const label of ['abcdefg', '汉字🙂\nsecond', '']) {
      for (const reversed of [false, true]) {
        const { editor, unmount } = await mount({ value: label })
        const start = editor.posFromIndex(0)
        const end = editor.posFromIndex(label.length)
        editor.setSelection(reversed ? end : start, reversed ? start : end)
        shortcut(editor, key, shift)
        expect(editor.getSelection()).toBe('url')
        editor.replaceSelection('DEST')
        expect(editor.getValue()).toBe(prefix + label + '](DEST)')
        unmount()
      }
    }
    const { editor } = await mount({ value: prefix + 'label](url) suffix' })
    editor.setSelection(
      editor.posFromIndex(prefix.length + 5),
      editor.posFromIndex(prefix.length),
    )
    shortcut(editor, key, shift)
    expect(editor.getValue()).toBe('label suffix')
    expect(editor.getSelection()).toBe('label')
  },
)
