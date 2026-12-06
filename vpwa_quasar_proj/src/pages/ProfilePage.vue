<template>
  <q-page padding class="row justify-center items-start">
    <q-card class="profile-card">
      <q-card-section class="row items-center no-wrap">
        <q-avatar size="64px" color="primary" text-color="black" icon="person" class="q-mr-md" />
        <div class="col ellipsis">
          <div class="text-h5 ellipsis">Welcome, {{ session.nickname }}!</div>
          <div v-if="session.user" class="text-grey-7 ellipsis">
            {{ session.user.firstName }} {{ session.user.lastName }} · {{ session.user.email }}
          </div>
        </div>
      </q-card-section>

      <q-separator />

      <q-card-section>
        <div class="text-subtitle1 q-mb-sm">Status</div>
        <q-btn-toggle
          :model-value="session.status"
          spread
          no-caps
          unelevated
          toggle-color="primary"
          :options="statusOptions"
          @update:model-value="setStatus"
        />
        <div class="text-caption text-grey-7 q-mt-sm">
          DND - no notifications. Offline - messages do not arrive; channels update automatically when you
          go online again.
        </div>
      </q-card-section>

      <q-separator />

      <q-card-section>
        <div class="text-subtitle1">Notifications</div>
        <q-toggle
          :model-value="session.onlyMentions"
          label="Notify me only about messages addressed to me (@nickname)"
          @update:model-value="setOnlyMentions"
        />
        <div class="row items-center q-mt-sm">
          <span class="text-caption text-grey-7 col">Desktop notifications: {{ permission }}</span>
          <q-btn
            v-if="permission === 'default'"
            flat
            color="primary"
            label="Allow"
            @click="askPermission"
          />
        </div>
      </q-card-section>

      <q-separator />

      <q-card-section class="text-grey-8">
        Pick a channel in the menu or type <code>/help</code> in the command line below.
      </q-card-section>
    </q-card>
  </q-page>
</template>

<script setup>
import { ref } from 'vue'
import { session, STATUSES, setStatus, setOnlyMentions } from '@/data/store'
import { notificationPermission } from '@/data/notifications'

const permission = ref(notificationPermission())
const statusOptions = Object.entries(STATUSES).map(([value, s]) => ({ value, label: s.label }))

async function askPermission() {
  permission.value = await Notification.requestPermission()
}
</script>

<style scoped>
.profile-card {
  width: 100%;
  max-width: 600px;
  border-radius: 16px;
}
</style>
