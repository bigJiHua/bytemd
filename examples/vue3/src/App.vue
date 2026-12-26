<script setup lang="ts">
import { ref } from 'vue'
import { AsyncEditor } from '@jihua/bytemd-vue-next/async'
import gfm from '@jihua/bytemd-plugin-gfm'
import '@jihua/bytemd/dist/index.css'

let content = ref('')

const plugins = [gfm()]

const handleChange = (v: string) => {
  content.value = v
}
</script>

<template>
  <main>
    <AsyncEditor :value="content" :plugins="plugins" @change="handleChange" />
  </main>
</template>

<style>
#app {
  max-width: 1280px;
  margin: 0 auto;
  padding: 2rem;
  font-weight: normal;
}
</style>
