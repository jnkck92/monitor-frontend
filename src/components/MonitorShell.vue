<script setup lang="ts">
import { computed } from 'vue'
import type { Monitor } from '@/types/api'
import StateScreen from './StateScreen.vue'
import ConnectionStatusBar from './ConnectionStatusBar.vue'

const props = defineProps<{
  monitor: Monitor | null
  loading: boolean
  connectionOk: boolean
  connectedSince: number | null
  disconnectedSince: number | null
  announcementError?: string | null
  announcementConfigured?: boolean
}>()

const connectionSince = computed(() => (props.connectionOk ? props.connectedSince : props.disconnectedSince))
</script>

<template>
  <div class="app-shell">
    <div class="content">
      <StateScreen v-if="loading && !monitor">Verbinde…</StateScreen>
      <slot v-else-if="monitor" />
      <StateScreen v-else variant="error">
        <p>Keine Verbindung zum Server</p>
        <p class="hint">Erneuter Versuch läuft automatisch …</p>
      </StateScreen>
    </div>
    <div v-if="announcementError" class="announcement-error" role="alert">
      Sprachausgabe: {{ announcementError }}
    </div>
    <ConnectionStatusBar :connection-ok="connectionOk" :since="connectionSince" :announcement-configured="announcementConfigured" />
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}
.content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.hint {
  font-size: 1rem;
  color: var(--text-secondary);
  margin-top: 0.5rem;
}
.announcement-error {
  padding: 0.4rem clamp(0.8rem, 2vw, 2rem);
  color: var(--color-error);
  background: var(--bg-header);
  font-size: var(--fs-sm);
}
</style>
