<script setup lang="ts">
import { AsyncEditor } from '@jihua/bytemd-vue-next/async'
import gfm from '@jihua/bytemd-plugin-gfm'

const content = ref('')
const plugins = [gfm()]
const handleChange = (v: string) => {
  content.value = v
}
</script>

<template>
  <ClientOnly>
    <AsyncEditor :value="content" :plugins="plugins" @change="handleChange" />
  </ClientOnly>
</template>
