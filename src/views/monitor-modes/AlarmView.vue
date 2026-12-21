<script setup lang="ts">
import { computed } from 'vue'
import AlarmHeader from '@/components/AlarmHeader.vue'
import UnitGrid from '@/components/UnitGrid.vue';
import { useRelativeTime } from '@/composables/useRelativeTime'

import type { Unit, Alarm } from '@/types/api'

const props = defineProps<{
  alarm: Alarm
  units: Unit[]
}>()

const { formatDateTime } = useRelativeTime()
const alarmRelativeTime = computed(() => formatDateTime(props.alarm.timestamp))
</script>

<template>
  <div class="wrapper">
    <AlarmHeader :alarm="alarm" :show-address="true" :relative-alarm-time="alarmRelativeTime" show-status-summary />
    <div class="unitGridWrapper">
      <UnitGrid :units="units" show-alert-state/>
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

.unitGridWrapper{
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  padding: 1rem;
}
</style>
