/// <reference types="vite/client" />

interface StarlightDevHook {
  skip: () => boolean
  state: () => string
  phase: () => string
  elapsed: () => number
}

interface Window {
  __STARLIGHT_DEV__?: StarlightDevHook
}
