import * as bytemd from 'bytemd'
import React, { useEffect, useRef, useState } from 'react'

export interface EditorProps extends bytemd.EditorProps {
  onChange?(value: string): void
}

export const Editor: React.FC<EditorProps> = ({
  onChange,
  layoutContainment = false,
  ...props
}) => {
  const ed = useRef<bytemd.Editor>()
  const el = useRef<HTMLDivElement>(null)
  const onChangeRef = useRef<EditorProps['onChange']>()
  const nextFile = useRef(0)
  const pendingFiles = useRef(new Map<number, () => void>())
  const [committedFile, requestCommit] = useState(0)

  useEffect(() => {
    if (!el.current) return

    const pending = pendingFiles.current
    const editor = new bytemd.Editor({
      target: el.current,
      props: { ...props, layoutContainment },
      waitForFileCommit: () =>
        new Promise<void>((resolve) => {
          const id = ++nextFile.current
          pending.set(id, resolve)
          requestCommit(id)
        }),
    })
    editor.$on('change', (e: CustomEvent<{ value: string }>) => {
      onChangeRef.current?.(e.detail.value)
    })
    ed.current = editor

    return () => {
      pending.forEach((resolve) => resolve())
      pending.clear()
      editor.$destroy()
    }
  }, [])

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    // TODO: performance
    ed.current?.$set({
      documentId: undefined,
      editorConfig: undefined,
      uploadImages: undefined,
      ...props,
      layoutContainment,
    })
  }, [props, layoutContainment])

  useEffect(() => {
    const pending = pendingFiles.current
    for (const [id, resolve] of pending) {
      if (id > committedFile) break
      pending.delete(id)
      resolve()
    }
  }, [committedFile])

  return <div ref={el}></div>
}
