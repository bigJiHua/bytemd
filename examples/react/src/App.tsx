import './App.css'
import pluginGfm from '@jihua/bytemd-plugin-gfm'
import { Editor } from '@jihua/bytemd-react'
import '@jihua/bytemd/dist/index.css'
import React, { useMemo, useState } from 'react'

async function uploadImages(files: File[]) {
  return files.map(() => ({ url: 'https://picsum.photos/200/300' }))
}

function App() {
  const [value, setValue] = useState('')
  const plugins = useMemo(() => [pluginGfm()], [])

  return (
    <div className="App">
      <Editor
        value={value}
        plugins={plugins}
        uploadImages={uploadImages}
        onChange={(v) => {
          setValue(v)
        }}
      />
    </div>
  )
}

export default App
