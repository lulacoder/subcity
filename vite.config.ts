import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackRouter } from '@tanstack/router-plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const config = defineConfig({
  // The prerender step reads the manifest to find the home page's files
  build: { manifest: true },
  define: {
    // The year in the prerendered footer, which React must match on load
    'import.meta.env.BUILD_YEAR': JSON.stringify(new Date().getFullYear()),
  },
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    tailwindcss(),
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    viteReact(),
  ],
})

export default config
