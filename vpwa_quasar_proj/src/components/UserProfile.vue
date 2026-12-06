<template>
  <q-btn flat no-caps class="profile-btn">
    <q-avatar size="3.5rem" color="primary" text-color="black" icon="person">
      <q-badge floating rounded :color="current.color" class="status-dot" />
    </q-avatar>

    <div class="column items-start q-ml-sm info">
      <span class="text-weight-medium ellipsis">{{ session.nickname }}</span>
      <span class="text-caption ellipsis">{{ current.label }}</span>
    </div>

    <q-menu anchor="top left" self="bottom left" :offset="[0, 8]">
      <q-list style="width: 200px">
        <q-item
          v-for="(opt, value) in STATUSES"
          :key="value"
          clickable
          v-close-popup
          :active="value === session.status"
          @click="setStatus(value)"
        >
          <q-item-section avatar>
            <q-icon name="circle" :color="opt.color" size="14px" />
          </q-item-section>
          <q-item-section>{{ opt.label }}</q-item-section>
        </q-item>

        <q-separator />

        <q-item clickable v-close-popup to="/profile">
          <q-item-section avatar><q-icon name="settings" /></q-item-section>
          <q-item-section>Profile & settings</q-item-section>
        </q-item>

        <q-item clickable v-close-popup @click="logout">
          <q-item-section avatar>
            <q-icon name="logout" color="negative" />
          </q-item-section>
          <q-item-section class="text-negative">Log out</q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </q-btn>
</template>

<script setup>
import { computed } from 'vue'
import { session, STATUSES, setStatus, logout } from '@/data/store'

// after logout() the session is empty and MainLayout.vue redirects to /login
const current = computed(() => STATUSES[session.status] || STATUSES.online)
</script>

<style scoped>
.profile-btn {
  width: 200px;
  justify-content: flex-start;
  padding: 6px 12px 6px 3px;
  border-radius: 12px;
  background-color: #ffffff;
  color: #1d1d1d;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);
}

.profile-btn :deep(.q-focus-helper) {
  display: none;
}

.status-dot {
  width: 14px;
  height: 14px;
  border: 2px solid white;
}

.profile-btn :deep(.q-btn__content) {
  justify-content: flex-start;
  flex-wrap: nowrap;
  width: 100%;
}

.info {
  min-width: 0;
}

/* phones: only the avatar */
@media (max-width: 599px) {
  .profile-btn {
    width: auto;
    padding: 3px;
  }
  .info {
    display: none;
  }
}
</style>
