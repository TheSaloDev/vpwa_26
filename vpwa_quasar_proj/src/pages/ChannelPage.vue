<template>
  <q-page :style-fn="pageHeight" class="column no-wrap">
    <template v-if="channel">
      <div class="channel-header row items-center no-wrap">
        <q-icon :name="channel.type === 'private' ? 'lock' : 'tag'" size="24px" class="q-mr-sm" />
        <div class="column col ellipsis">
          <span class="text-subtitle1 text-weight-bold ellipsis">{{ channel.name }}</span>
          <span class="text-caption text-grey-7 ellipsis">
            {{ channel.type === 'private' ? 'Private' : 'Public' }} channel · admin {{ channel.admin }}
          </span>
        </div>
        <MembersMenu :channel="channel" />
      </div>

      <!-- key -> fresh list (and infinite scroll state) for every channel -->
      <MessageList :key="channel.name" :channel="channel" class="col" />

      <TypingBar :channel="channel" />
    </template>

    <!-- channel is not in my list - the server decides if I can join it -->
    <div v-else class="text-center text-grey-7 q-pt-xl q-px-md">
      You are not a member of #{{ route.params.id }}.
      <div class="q-mt-md">
        <q-btn color="primary" label="Join channel" @click="join" />
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { findChannel, joinChannel, loadMembers } from '@/data/store'
import MembersMenu from '@/components/MembersMenu.vue'
import MessageList from '@/components/MessageList.vue'
import TypingBar from '@/components/TypingBar.vue'

const route = useRoute()
const router = useRouter()
const $q = useQuasar()

// only channels I am a member of are in the store
const channel = computed(() => findChannel(route.params.id))

// member list (with statuses) for the header
watch(
  channel,
  (ch) => {
    if (ch && !ch.membersLoaded) loadMembers(ch).catch(() => {})
  },
  { immediate: true },
)

// page fills exactly the space between header and footer -> messages scroll inside
const pageHeight = (offset, height) => ({ height: `${height - offset}px`, minHeight: 0 })

async function join() {
  const res = await joinChannel(String(route.params.id))
  if (!res.ok) $q.notify({ type: 'negative', message: res.text })
  else router.replace(`/channel/${res.go}`)
}
</script>

<style scoped>
.channel-header {
  padding: 10px 16px;
  background: white;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  z-index: 1;
}
</style>
