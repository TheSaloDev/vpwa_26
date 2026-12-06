<template>
  <div class="column full-height no-wrap">
    <!-- invitations are highlighted and pinned to the top -->
    <q-list v-if="invitations.length" class="invites">
      <q-item-label header class="text-weight-bold text-black">
        <q-icon name="mail" class="q-mr-xs" /> Invitations
      </q-item-label>
      <q-item v-for="c in invitations" :key="c.name" class="invite-item">
        <q-item-section avatar>
          <q-icon :name="c.type === 'private' ? 'lock' : 'tag'" />
        </q-item-section>
        <q-item-section>
          <q-item-label class="text-weight-bold">{{ c.name }}</q-item-label>
          <q-item-label caption>from {{ c.invitedBy || c.admin }} · {{ c.type }}</q-item-label>
        </q-item-section>
        <q-item-section side>
          <div class="row no-wrap">
            <q-btn round flat dense size="sm" color="positive" icon="check" @click="accept(c)">
              <q-tooltip>Accept</q-tooltip>
            </q-btn>
            <q-btn round flat dense size="sm" color="negative" icon="close" @click="decline(c)">
              <q-tooltip>Decline</q-tooltip>
            </q-btn>
          </div>
        </q-item-section>
      </q-item>
    </q-list>

    <q-list class="col scroll">
      <q-item-label header class="row items-center no-wrap">
        <span class="col">Channels</span>
        <q-btn round flat dense size="sm" icon="add" @click="createOpen = true">
          <q-tooltip>Create channel</q-tooltip>
        </q-btn>
      </q-item-label>

      <q-item
        v-for="c in channels"
        :key="c.name"
        clickable
        :to="`/channel/${c.name}`"
        active-class="bg-grey-3 text-black"
      >
        <q-item-section avatar>
          <q-icon :name="c.type === 'private' ? 'lock' : 'tag'" />
        </q-item-section>
        <q-item-section>
          <q-item-label class="ellipsis">{{ c.name }}</q-item-label>
          <q-item-label v-if="isAdmin(c)" caption>admin</q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-btn round flat dense size="sm" icon="more_vert" @click.stop.prevent>
            <q-menu auto-close>
              <q-list style="min-width: 160px">
                <q-item clickable @click="leave(c)">
                  <q-item-section avatar><q-icon name="logout" /></q-item-section>
                  <q-item-section>Leave</q-item-section>
                </q-item>
                <q-item v-if="isAdmin(c)" clickable class="text-negative" @click="remove(c)">
                  <q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section>
                  <q-item-section>Delete</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
        </q-item-section>
      </q-item>

      <div v-if="!channels.length" class="q-pa-md text-grey-7 text-caption">
        No channels yet. Create one or type <code>/join name</code>.
      </div>
    </q-list>

    <q-dialog v-model="createOpen">
      <q-card style="width: 360px; max-width: 90vw">
        <q-card-section class="text-h6">Create channel</q-card-section>
        <q-card-section class="q-pt-none">
          <q-input
            v-model="newName"
            autofocus
            outlined
            label="Channel name"
            prefix="#"
            :error="!!createError"
            :error-message="createError"
            @keyup.enter="create"
          />
          <q-toggle v-model="newPrivate" label="Private channel" />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn color="primary" label="Create" @click="create" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import {
  channels,
  invitations,
  isAdmin,
  joinChannel,
  acceptInvite,
  declineInvite,
  cancelMembership,
  quitChannel,
} from '@/data/store'

const $q = useQuasar()
const route = useRoute()
const router = useRouter()

const createOpen = ref(false)
const newName = ref('')
const newPrivate = ref(false)
const createError = ref('')

async function create() {
  const res = await joinChannel(newName.value.trim(), newPrivate.value)
  if (!res.ok) {
    createError.value = res.text
    return
  }
  createOpen.value = false
  newName.value = ''
  newPrivate.value = false
  createError.value = ''
  router.push(`/channel/${res.go}`)
}

async function accept(c) {
  const res = await acceptInvite(c)
  if (res.ok) router.push(`/channel/${res.go}`)
  else $q.notify({ type: 'negative', message: res.text })
}

async function decline(c) {
  const res = await declineInvite(c)
  if (!res.ok) $q.notify({ type: 'negative', message: res.text })
}

// after leaving / deleting the open channel go to the start page (same as CommandLine.vue)
function leaveIfCurrent(c) {
  if (String(route.params.id).toLowerCase() === c.name.toLowerCase()) router.push('/')
}

function leave(c) {
  const msg = isAdmin(c)
    ? `You are the admin of #${c.name}. If you leave, the channel will be deleted.`
    : `Leave #${c.name}?`
  $q.dialog({ title: 'Leave channel', message: msg, cancel: true }).onOk(async () => {
    const res = await cancelMembership(c)
    if (res.ok) leaveIfCurrent(c)
    $q.notify({ message: res.text, type: res.ok ? undefined : 'negative' })
  })
}

function remove(c) {
  $q.dialog({
    title: 'Delete channel',
    message: `Delete #${c.name} for all members?`,
    cancel: true,
    ok: { color: 'negative', label: 'Delete' },
  }).onOk(async () => {
    const res = await quitChannel(c)
    if (res.ok) leaveIfCurrent(c)
    $q.notify({ message: res.text, type: res.ok ? undefined : 'negative' })
  })
}
</script>

<style scoped>
.invites {
  background: #fff6d6;
  border-bottom: 2px solid #fdb927;
}

.invite-item {
  border-left: 4px solid #fdb927;
}
</style>
