<script setup lang="ts">
import { computed } from 'vue'
import AlarmHeader from '@/components/AlarmHeader.vue'
import AlarmMap from '@/components/AlarmMap.vue'
import { useRelativeTime } from '@/composables/useRelativeTime'
import { alarmStatusColor } from '@/utils/alarmStatus'

import type { Alarm } from '@/types/api'

const props = defineProps<{
  alarm: Alarm
}>()

const hasCoords = computed(() => props.alarm.lat != null && props.alarm.lon != null)

const personGroups = computed(() => props.alarm.responses ?? [])
const { formatRelativeTime, formatDateTime } = useRelativeTime()

const alarmRelativeTime = computed(() => formatDateTime(props.alarm.timestamp))
</script>

<template>
  <div class="wrapper">
    <AlarmHeader :alarm="alarm" :show-address="false" :show-elapsed="false" :relative-alarm-time="alarmRelativeTime" />
    <div class="content">
      <section class="personnel" aria-labelledby="personnel-title">
        <div v-if="personGroups.length" class="person-groups" role="region" aria-label="Statusgruppen" tabindex="0">
          <section
            v-for="(group, index) in personGroups"
            :key="group.statusId ?? index"
            class="person-group"
            :style="{ '--group-accent': alarmStatusColor(group.status) }"
          >
            <header class="group-heading">
              <h3>{{ group.status ?? 'Unbekannter Status' }}</h3>
              <span class="person-count">
                {{ group.persons?.length ?? 0 }}<span class="sr-only"> {{ group.persons?.length === 1 ? 'Person' : 'Personen' }}</span>
              </span>
            </header>
            <ul
              v-if="group.persons?.length"
              tabindex="0"
              :aria-label="`Personen: ${group.status ?? 'Unbekannter Status'}`"
            >
              <li v-for="(person, personIndex) in group.persons" :key="person.userId ?? personIndex">
                <span class="person-name">{{ person.name ?? 'Unbekannte Person' }}</span>
                <span class="person-time">{{ formatRelativeTime(person.ts) }}</span>
              </li>
            </ul>
            <p v-else class="group-empty">Keine Personen</p>
          </section>
        </div>
        <p v-else class="personnel-empty">Keine Rückmeldungen vorhanden</p>
      </section>
      <div class="side">
        <div class="map-block">
          <div v-if="hasCoords && alarm.address" class="address">
            <span class="street">{{ alarm.address }}</span>
          </div>
          <AlarmMap v-if="hasCoords" :lat="alarm.lat!" :lon="alarm.lon!" />
          <div v-else class="map-empty">
            <span class="map-empty-title">Keine Kartenposition</span>
            <span v-if="alarm.address" class="map-empty-text">{{ alarm.address }}</span>
            <span v-else class="map-empty-text">Es wurde kein Standort übermittelt</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wrapper {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.content {
  display: flex;
  flex: 1;
  min-height: 0;
  gap: 1rem;
  padding: 1rem;
}

.side {
  flex: 1.1;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.map-block {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  flex: 1;
  min-height: 0;
}

.personnel {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.personnel-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.personnel-heading h2 {
  font-size: clamp(1.2rem, 2vw, 1.8rem);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.person-groups {
  flex: 1;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(9rem, 1fr);
  grid-template-rows: minmax(9rem, 1fr);
  gap: 0.75rem;
  min-height: 0;
  overflow: auto;
}

.person-group {
  --group-accent: var(--text-secondary);
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  padding: clamp(0.75rem, 1vw, 1rem);
  border: 1px solid var(--border-tile);
  border-top: 4px solid var(--group-accent);
  border-radius: var(--border-radius);
  background: var(--bg-tile-active);
}

.group-heading {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.5rem;
}

.group-heading h3 {
  flex: 1;
  min-width: 0;
  font-size: clamp(1.1rem, 1.8vw, 1.6rem);
  line-height: 1.2;
  overflow-wrap: anywhere;
  color: var(--group-accent);
}

.person-count {
  flex-shrink: 0;
  min-width: 2rem;
  padding: 0.25rem 0.65rem;
  border: 1px solid currentColor;
  border-radius: 999px;
  background: var(--bg-badge);
  color: var(--group-accent);
  font-size: clamp(0.85rem, 1.2vw, 1.1rem);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.person-group ul {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-height: 0;
  list-style: none;
  margin-top: 0.75rem;
  overflow-y: auto;
  scrollbar-gutter: stable;
}

.person-groups:focus-visible,
.person-group ul:focus-visible {
  outline: 2px solid var(--text-bright);
  outline-offset: -2px;
}

.person-group li {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.1rem;
  padding: 0.4rem 0.6rem;
  border: 1px solid #536b8a;
  border-radius: var(--border-radius);
  background: #27374d;
  font-size: clamp(1rem, 1.5vw, 1.4rem);
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.person-time {
  color: var(--text-secondary);
  font-size: clamp(0.9rem, 1.2vw, 1.1rem);
}

.person-name {
  min-width: 0;
  font-weight: 700;
}

.personnel-empty,
.group-empty {
  color: var(--text-secondary);
  font-size: clamp(1rem, 1.4vw, 1.2rem);
}

.group-empty { margin-top: 0.75rem; }

.address {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  line-height: 1.15;
  padding: 0.5rem 1rem;
  color: #fff;
  background: var(--color-alarm, #1a6bff);
  border-radius: var(--border-radius);
}
.street { font-size: clamp(1.6rem, 4vw, 3.4rem); font-weight: 800; }
.city   { font-size: clamp(1rem, 2vw, 1.6rem); font-weight: 600; opacity: 0.9; }

.map-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  text-align: center;
  padding: 1rem;
  border: 1px dashed var(--border-faint);
  border-radius: var(--border-radius);
  color: var(--text-subtle);
}
.map-empty-title { font-size: clamp(1rem, 2vw, 1.6rem); text-transform: uppercase; letter-spacing: .05em; }
.map-empty-text { font-size: clamp(1.2rem, 3vw, 2.6rem); color: var(--text-bright); }

@media (max-width: 800px) {
  .content {
    flex-direction: column;
    padding: 0.5rem;
    gap: 0.5rem;
  }

  .personnel { flex: 3; }
  .side { flex: 2; min-height: 0; }
}
</style>
