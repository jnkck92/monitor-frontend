<script setup lang="ts">
import { computed } from 'vue'
import { useElapsed } from '@/composables/useElapsed'
import { alarmStatusColor } from '@/utils/alarmStatus'
import type { Alarm } from '@/types/api'

const props = defineProps<{ alarm: Alarm, showAddress: boolean, showElapsed?: boolean, relativeAlarmTime?: string, showStatusSummary?: boolean }>()

const alarmDateObj = computed(() => {
  if (!props.alarm.timestamp) return null
  const date = new Date(props.alarm.timestamp)
  return Number.isNaN(date.getTime()) ? null : date
})

const alarmTime = computed(() => {
  if (!alarmDateObj.value) return null
  return alarmDateObj.value.toLocaleTimeString('de-DE', {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
})

const { elapsed } = useElapsed(() =>
  alarmDateObj.value ? Math.floor(alarmDateObj.value.getTime() / 1000) : null
)
</script>

<template>
  <header class="header">
    <div class="priority-bar" :style="{ backgroundColor: alarm.color }">
      <span>{{ alarm.keyword }} - {{ alarm.label || 'Keine AAO hinterlegt' }}</span>
    </div>
    <div class="body">
      <div class="keyword">{{ alarm.description }}</div>
      <!--<p v-if="alarm.description" class="message">{{ alarm.keyword }} 1</p>-->
      <div v-if="alarm.address && showAddress" class="address">{{ alarm.address }} 2</div>
      <p v-if="alarm.hint" class="hint-text">{{ alarm.hint }} 3</p>
    </div>

    <div
      v-if="alarm.timestamp || (showStatusSummary && alarm.responses?.length)"
      class="kpi-strip"
      :class="{ 'has-statuses': showStatusSummary && alarm.responses?.length }"
    >
      <div v-if="alarm.timestamp && showElapsed !== false" class="kpi">
        <span class="kpi-value elapsed">{{ elapsed }}</span>
      </div>
      <div class="kpi">
        <span class="kpi-value">{{ alarmTime ?? 'Zeit unbekannt' }}<template v-if="relativeAlarmTime"> Uhr</template></span>
        <template v-if="relativeAlarmTime">
          <span aria-hidden="true">·</span>
          <span class="kpi-value elapsed">{{ relativeAlarmTime }}</span>
        </template>
      </div>
      <ul v-if="showStatusSummary && alarm.responses?.length" class="status-summary" aria-label="Personalrückmeldungen">
        <li
          v-for="(group, index) in alarm.responses"
          :key="group.statusId ?? index"
          class="status-item"
          :style="{ '--group-accent': alarmStatusColor(group.status) }"
        >
          <span>{{ group.status ?? 'Unbekannter Status' }}</span>
          <span class="person-count">
            {{ group.persons?.length ?? 0 }}<span class="sr-only"> {{ group.persons?.length === 1 ? 'Person' : 'Personen' }}</span>
          </span>
        </li>
      </ul>
    </div>
  </header>
</template>

<style scoped>
.header {
  display: flex;
  flex-direction: column;
  background-color: var(--bg-surface);
  padding: 1rem;
}

.priority-bar {
  font-family: 'Courier New', 'Consolas', monospace;
  font-size: clamp(0.9rem, 1.8vw, 1.6rem);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #fff;
  padding: 0.4rem 1rem;
}

.body {
  padding: clamp(0.8rem, 1.5vw, 1.5rem) 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.keyword {
  font-size: clamp(2rem, 5.5vw, 7rem);
  font-weight: 900;
  color: var(--text-bright);
  line-height: 1;
}

.address {
  font-size: clamp(0.9rem, 2.5vw, 2.2rem);
  color: var(--text-secondary);
}

.message {
  font-size: clamp(0.9rem, 2.5vw, 2.2rem);
  color: var(--text-secondary);
  line-height: 1.3;
}

.kpi-strip {
  display: flex;
  border: 1px solid var(--border-tile);
  border-radius: var(--border-radius);
  padding: 5px;
}

.kpi-strip.has-statuses {
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
}

.kpi-strip.has-statuses .kpi {
  flex: 0 1 auto;
}

.status-summary {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem 1rem;
  min-width: 0;
  margin-left: auto;
  list-style: none;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  max-width: 100%;
  color: var(--group-accent);
  font-size: clamp(0.9rem, 1.3vw, 1.2rem);
  font-weight: 700;
  overflow-wrap: anywhere;
}

.person-count {
  flex-shrink: 0;
  min-width: 2rem;
  padding: 0.2rem 0.5rem;
  border: 1px solid currentColor;
  border-radius: 999px;
  background: var(--bg-badge);
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.kpi {
  flex: 1;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: center;
  gap: 0.4em;
  padding: clamp(0.25rem, 0.6vh, 0.5rem);
}

.kpi:last-child { border-right: none; }
.kpi:only-child {
  justify-content: flex-start;
  padding-inline: 0.75rem;
}

.kpi-label {
  font-size: clamp(0.9rem, 1.3vw, 1.15rem);
  font-weight: 600;
  color: var(--text-secondary);
}

.kpi-value {
  font-family: 'Courier New', 'Consolas', monospace;
  font-size: clamp(0.9rem, 1.8vw, 1.4rem);
  font-weight: 900;
  color: var(--text-bright);
  font-variant-numeric: tabular-nums;
}

.kpi-value.elapsed { color: var(--color-elapsed); }

.no-rule { color: #fff; font-weight: 800; }


.hint-text {
  font-size: clamp(0.8rem, 1.6vw, 1.2rem);
  color: var(--text-subtle);
  font-style: italic;
}
</style>
