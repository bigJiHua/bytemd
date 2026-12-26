<script>
  import { onMount } from 'svelte'
  import { Editor } from '@jihua/bytemd'
  import gfm from '@jihua/bytemd-plugin-gfm'
  import '@jihua/bytemd/dist/index.css'

  /** @type {HTMLDivElement} */
  let target
  onMount(() => {
    const editor = new Editor({ target, props: { value: '', plugins: [gfm()] } })
    editor.$on('change', (event) => editor.$set({ value: event.detail.value }))
    return () => editor.$destroy()
  })
</script>

<div class="container" bind:this={target}></div>

<style>
  .container {
    max-width: 1200px;
    margin: 0 auto;
  }
</style>
