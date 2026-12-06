<template>
  <div class="terminal">
    <div v-if="log.length" class="log" ref="logEl">
      <q-btn class="close" flat round dense size="xs" icon="close" color="grey-5" @click="log = []" />
      <div v-for="(line, i) in log" :key="i" class="line" :class="line.kind">{{ line.text }}</div>
    </div>

    <q-input
      v-model="text"
      dense
      borderless
      dark
      :placeholder="placeholder"
      class="input"
      @update:model-value="onInput"
      @keyup.enter="submit"
    >
      <template #prepend>
        <span class="prompt">&gt;</span>
      </template>
    </q-input>
  </div>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  findChannel,
  joinChannel,
  inviteUser,
  revokeUser,
  kickUser,
  quitChannel,
  cancelMembership,
  listMembers,
  sendMessage,
  sendTyping,
} from '@/data/store'

const route = useRoute()
const router = useRouter()

const text = ref('')
const log = ref([])
const logEl = ref(null)

const channel = computed(() => findChannel(route.params.id))

const placeholder = computed(() =>
  channel.value ? `Message #${channel.value.name} (or /help)` : 'Type /help or /join channelName',
)

const HELP = [
  'Commands:',
  '  /join channelName [private]  join a public channel or create a new one',
  '  /invite nickName             invite a user (admin only in private channels)',
  '  /revoke nickName             remove a user from a private channel (admin)',
  '  /kick nickName               vote to kick (3 votes = ban), admin bans immediately',
  '  /quit                        delete the current channel (admin)',
  '  /cancel                      leave the current channel (admin -> channel is deleted)',
  '  /list                        list members of the current channel',
  '  /clear                       clear this output',
  'Plain text is sent as a message, @nickName addresses a user.',
].join('\n')

// what I type is shown to the others in real time ("Ed is typing"), commands are not
let lastTyped = ''
function onInput(value) {
  const t = String(value ?? '')
  const shown = t.startsWith('/') ? '' : t
  if (shown === lastTyped) return
  lastTyped = shown
  sendTyping(channel.value, shown)
}

// after /quit or /cancel of the open channel go to the start page
// (channel names are case-insensitive, the URL may differ in letter case)
const leaveIfCurrent = (ch) => {
  if (ch && String(route.params.id).toLowerCase() === ch.name.toLowerCase()) router.push('/')
}

const commands = {
  help: () => ({ ok: true, text: HELP }),
  clear: () => {
    log.value = []
    return null
  },
  join: ([name, flag]) => {
    if (flag && flag.toLowerCase() !== 'private')
      return { ok: false, text: 'Usage: /join channelName [private]' }
    return joinChannel(name, !!flag)
  },
  invite: ([nick]) => inviteUser(channel.value, nick),
  revoke: ([nick]) => revokeUser(channel.value, nick),
  kick: ([nick]) => kickUser(channel.value, nick),
  quit: async () => {
    const ch = channel.value
    const res = await quitChannel(ch)
    if (res.ok) leaveIfCurrent(ch)
    return res
  },
  cancel: async () => {
    const ch = channel.value
    const res = await cancelMembership(ch)
    if (res.ok) leaveIfCurrent(ch)
    return res
  },
  list: () => listMembers(channel.value),
}

function addLog(...lines) {
  log.value.push(...lines)
  log.value = log.value.slice(-30)
  nextTick(() => {
    if (logEl.value) logEl.value.scrollTop = logEl.value.scrollHeight
  })
}

async function submit() {
  const raw = text.value.trim()
  if (!raw) return
  text.value = ''
  onInput('')

  if (!raw.startsWith('/')) {
    const res = await sendMessage(channel.value, raw)
    if (!res.ok) addLog({ text: res.text, kind: 'error' })
    return
  }

  const [first, ...args] = raw.slice(1).split(/\s+/)
  const name = first.toLowerCase()
  const cmd = commands[name]

  if (!cmd) {
    addLog({ text: `> ${raw}`, kind: 'cmd' }, { text: `Unknown command: /${name}. Type /help`, kind: 'error' })
    return
  }
  // every command (except /help, /clear) is an API call - the server decides
  const res = await cmd(args)
  if (!res) return
  addLog({ text: `> ${raw}`, kind: 'cmd' }, { text: res.text, kind: res.ok ? 'ok' : 'error' })
  if (res.ok && res.go) router.push(`/channel/${res.go}`)
}
</script>

<style scoped>
.terminal {
  position: relative;
  background: #1d1d1d;
  color: #d0d0d0;
  font-family: monospace;
  padding: 8px 16px;
  border-radius: 12px;
}

.log {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 100%;
  max-height: 200px;
  overflow-y: auto;
  padding: 8px 16px;
  background: rgba(29, 29, 29, 0.94);
  border-radius: 12px 12px 0 0;
}

.close {
  position: sticky;
  top: 0;
  float: right;
}

.line {
  font-size: 13px;
  white-space: pre-wrap;
}

.line.cmd {
  color: #9e9e9e;
}
.line.error {
  color: #ff8a80;
}
.line.ok {
  color: #b9f6ca;
}

.prompt {
  color: #fdb927;
}
</style>
