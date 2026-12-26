import type { EditorProps } from 'bytemd'
import type { DefineComponent } from 'vue'

type Editor = DefineComponent<
  Partial<EditorProps> & { onChange?: (value: string) => void }
>
declare const Editor: Editor
export default Editor
