import { Editor, type EditorProps } from '../src/editor'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react-dom/test-utils'
import { tick } from 'svelte'

function pasteImage(editor: { getInputField(): HTMLElement }) {
  const paste = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(paste, 'clipboardData', {
    value: {
      items: [{ type: 'image/png', getAsFile: () => new File([], 'a.png') }],
      getData: () => '',
    },
  })
  editor.getInputField().dispatchEvent(paste)
}

test.each([
  'replace',
  'same text',
  'read only',
  'remove uploader',
  'unmount',
  'same document',
  'two uploads',
  'two uploads and replacement',
])('React batches upload completion with %s', async (transition) => {
  ;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  const focus = vi.spyOn(window, 'focus').mockImplementation(() => {})
  const changes: string[] = []
  const finish: Array<(result: { url: string }[]) => void> = []
  const uploadImages = vi.fn(
    () => new Promise<{ url: string }[]>((resolve) => finish.push(resolve)),
  )
  let update!: (next: Partial<EditorProps>) => void
  function Host() {
    const [props, setProps] = React.useState<EditorProps>({
      value: 'abc',
      documentId: 'a',
      uploadImages,
    })
    update = (next) => setProps((previous) => ({ ...previous, ...next }))
    return (
      <Editor
        {...props}
        onChange={(value) => {
          changes.push(value)
          update({ value })
        }}
      />
    )
  }
  try {
    await act(async () => {
      root.render(
        <React.StrictMode>
          <Host />
        </React.StrictMode>,
      )
    })
    const editor = (container.querySelector('.CodeMirror') as any).CodeMirror
    const multiple = transition.startsWith('two uploads')
    const replaced =
      transition === 'replace' || transition === 'two uploads and replacement'
    pasteImage(editor)
    if (multiple) pasteImage(editor)
    expect(uploadImages).toHaveBeenCalledTimes(multiple ? 2 : 1)
    await act(async () => {
      if (multiple) finish[1]([{ url: '/second' }])
      finish[0]([{ url: '/image' }])
      if (replaced) update({ documentId: 'b', value: 'new' })
      if (transition === 'same text') update({ documentId: 'b' })
      if (transition === 'read only')
        update({ editorConfig: { readOnly: true } })
      if (transition === 'remove uploader') update({ uploadImages: undefined })
      if (transition === 'unmount') root.render(null)
      if (transition === 'same document')
        editor.replaceRange('!', { line: 0, ch: 3 })
    })
    const inserted = 'abc!\n\n![a.png](</image>)'
    if (transition === 'two uploads') {
      const second = 'abc\n\n![a.png](</second>)'
      const both = second + '\n\n![a.png](</image>)'
      expect(changes).toEqual([second, both])
      expect(editor.getValue()).toBe(both)
      expect(editor.historySize()).toEqual({ undo: 2, redo: 0 })
      await act(async () => editor.undo())
      expect(editor.getValue()).toBe(second)
      await act(async () => editor.undo())
      expect(editor.getValue()).toBe('abc')
    } else if (transition === 'same document') {
      expect(changes).toEqual(['abc!', inserted])
      expect(editor.getValue()).toBe(inserted)
      expect(editor.historySize()).toEqual({ undo: 2, redo: 0 })
    } else {
      expect(changes).toEqual(replaced ? ['new'] : [])
      expect(editor.getValue()).toBe(replaced ? 'new' : 'abc')
      expect(editor.historySize()).toEqual({ undo: 0, redo: 0 })
      expect(focus).not.toHaveBeenCalled()
    }
  } finally {
    await act(async () => root.unmount())
    focus.mockRestore()
    container.remove()
    delete (globalThis as any).IS_REACT_ACT_ENVIRONMENT
  }
})

test('React clears document history and restores removed editing props', async () => {
  ;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  const uploadImages = vi.fn(async () => [])
  try {
    await act(async () => {
      root.render(
        <Editor
          value="abc"
          documentId="a"
          editorConfig={{ readOnly: true }}
          uploadImages={uploadImages}
        />,
      )
    })
    const editor = (container.querySelector('.CodeMirror') as any).CodeMirror
    expect(editor.isReadOnly()).toBe(true)
    editor.replaceRange('!', { line: 0, ch: 3 })
    editor.undo()
    expect(editor.historySize().redo).toBe(1)
    await act(async () => {
      root.render(<Editor value="abc" />)
    })
    await tick()
    expect(editor.isReadOnly()).toBe(false)
    expect(editor.historySize()).toEqual({ undo: 0, redo: 0 })
    pasteImage(editor)
    await tick()
    expect(uploadImages).not.toHaveBeenCalled()
    expect(editor.getValue()).toBe('abc')
  } finally {
    await act(async () => root.unmount())
    container.remove()
    delete (globalThis as any).IS_REACT_ACT_ENVIRONMENT
  }
})

test('React forwards layout containment and restores the default when the prop is removed', async () => {
  ;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  try {
    await act(async () => {
      root.render(<Editor value="Document" layoutContainment />)
      await tick()
    })
    expect(container.querySelector('.bytemd-body-contained')).not.toBeNull()
    const editor = (container.querySelector('.CodeMirror') as any).CodeMirror
    await act(async () => {
      root.render(<Editor value="Document" />)
      await tick()
    })
    expect(container.querySelector('.bytemd-body-contained')).toBeNull()
    expect((container.querySelector('.CodeMirror') as any).CodeMirror).toBe(
      editor,
    )
    expect(editor.getValue()).toBe('Document')
  } finally {
    await act(async () => root.unmount())
    container.remove()
    delete (globalThis as any).IS_REACT_ACT_ENVIRONMENT
  }
})
