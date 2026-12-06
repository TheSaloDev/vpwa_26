<template>
  <q-layout view="hHh Lpr fFf">
    <q-header elevated class="bg-dark text-white">
      <q-toolbar>
        <q-btn flat round dense icon="menu" aria-label="Toggle channels" @click="drawer = !drawer" />
        <q-toolbar-title class="text-weight-bold">Slaxx</q-toolbar-title>
        <q-btn flat round dense icon="account_circle" to="/profile" aria-label="Profile" />
      </q-toolbar>
    </q-header>

    <q-drawer v-model="drawer" show-if-above side="left" bordered :width="270">
      <ChannelList />
    </q-drawer>

    <q-page-container>
      <router-view />
    </q-page-container>

    <q-footer class="footer">
      <div class="footer-row">
        <UserProfile />
        <div class="command-wrap">
          <CommandLine />
        </div>
      </div>
    </q-footer>
  </q-layout>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import UserProfile from '@/components/UserProfile.vue'
import CommandLine from '@/components/CommandLine.vue'
import ChannelList from '@/components/ChannelList.vue'
import { initSession, session } from '@/data/store'
import { requestNotificationPermission } from '@/data/notifications'

const drawer = ref(false)

const router = useRouter()

// after a page reload: verify the stored token, load channels, connect the socket
initSession()

// logged out or token no longer valid (session cleared) -> back to the login page
watch(
  () => session.nickname,
  (nick) => {
    if (!nick) router.push('/login')
  },
)

onMounted(requestNotificationPermission)
</script>

<style scoped>
.footer {
  background: transparent;
}

.footer-row {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  padding: 8px 16px;
}

.command-wrap {
  flex: 1;
  min-width: 0;
}

@media (max-width: 599px) {
  .footer-row {
    gap: 8px;
    padding: 6px 8px;
  }
}
</style>
