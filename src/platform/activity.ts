import { invoke } from '@tauri-apps/api/core'
import { createActivityStore, createNativeActivityStore } from './activity-store.ts'
export const activityStore = window.__TAURI_INTERNALS__ ? createNativeActivityStore(window.localStorage, invoke) : createActivityStore(window.localStorage)
