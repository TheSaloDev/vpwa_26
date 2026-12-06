<template>
  <q-btn flat dense no-caps icon="people" :label="String(channel.members.length)">
    <q-tooltip>Members (/list)</q-tooltip>
    <q-menu anchor="bottom right" self="top right" :offset="[0, 8]">
      <q-list style="min-width: 240px">
        <q-item-label header>Members, {{ channel.members.length }}</q-item-label>

        <q-scroll-area style="height: 260px">
          <q-item v-for="nick in channel.members" :key="nick">
            <q-item-section avatar>
              <q-avatar size="40px" color="primary" text-color="black" icon="person">
                <q-badge floating rounded :color="STATUSES[memberStatus(nick)].color" class="status-dot" />
              </q-avatar>
            </q-item-section>

            <q-item-section>
              <q-item-label class="ellipsis">
                {{ nick }}
                <q-icon v-if="channel.admin === nick" name="star" color="amber" size="14px" />
              </q-item-label>
              <q-item-label caption>{{ STATUSES[memberStatus(nick)].label }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-scroll-area>
      </q-list>
    </q-menu>
  </q-btn>
</template>

<script setup>
import { STATUSES, memberStatus } from '@/data/store'

defineProps({
  channel: { type: Object, required: true },
})
</script>

<style scoped>
.status-dot {
  width: 12px;
  height: 12px;
  border: 2px solid white;
}
</style>
