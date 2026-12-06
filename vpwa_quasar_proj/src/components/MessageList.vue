<template>
  <div ref="scrollEl" class="messages scroll">
    <!-- reverse infinite scroll: older messages are loaded when scrolling up
         https://quasar.dev/vue-components/infinite-scroll -->
    <q-infinite-scroll reverse :offset="150" :disable="!channel.loaded || allLoaded" @load="onLoad">
      <template #loading>
        <div class="row justify-center q-my-md">
          <q-spinner-dots color="primary" size="32px" />
        </div>
      </template>

      <div v-if="!channel.loaded" class="row justify-center q-my-md">
        <q-spinner-dots color="primary" size="32px" />
      </div>
      <div v-else-if="allLoaded" class="text-center text-caption text-grey-7 q-my-md">
        This is the beginning of #{{ channel.name }}
      </div>

      <template v-for="m in channel.messages" :key="m.id">
        <div v-if="m.system" class="system text-caption text-grey-8 text-center q-my-xs">
          {{ m.text }} · {{ formatTime(m.time) }}
        </div>
        <div v-else class="message-row" :class="{ mention: isMentionOf(m.text, me) && m.author !== me }">
          <q-chat-message
            :name="m.author === me ? 'Me' : m.author"
            :text="[m.text]"
            :stamp="formatTime(m.time)"
            :sent="m.author === me"
            :bg-color="m.author === me ? 'primary' : 'grey-3'"
            text-color="black"
          />
        </div>
      </template>
    </q-infinite-scroll>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { session, isMentionOf, loadMessages, loadOlderMessages } from '@/data/store'

const props = defineProps({
  channel: { type: Object, required: true },
})

const me = computed(() => session.nickname)
const scrollEl = ref(null)

const allLoaded = computed(() => !props.channel.hasMore)

// older page from the server (GET /channels/:name/messages?before=<oldest id>);
// q-infinite-scroll in reverse mode keeps the scroll position after prepending
async function onLoad(index, done) {
  try {
    done(await loadOlderMessages(props.channel))
  } catch {
    done(true)
  }
}

function scrollToBottom() {
  nextTick(() => {
    const el = scrollEl.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

function nearBottom() {
  const el = scrollEl.value
  return el && el.scrollHeight - el.scrollTop - el.clientHeight < 120
}

// a new message at the end (not an older page at the start) -> scroll down
watch(
  () => props.channel.messages.at(-1)?.id,
  (now, before) => {
    if (!now || now === before) return
    const last = props.channel.messages.at(-1)
    if (nearBottom() || last.author === me.value) scrollToBottom()
  },
  { flush: 'pre' },
)

onMounted(async () => {
  if (!props.channel.loaded) await loadMessages(props.channel)
  scrollToBottom()
})

// after going back online the channel list is reloaded from the server (use case 9):
// the open channel becomes a new, empty object with the same name -> fetch its messages again
watch(
  () => props.channel,
  async (ch) => {
    if (ch.loaded) return
    await loadMessages(ch)
    scrollToBottom()
  },
)

function formatTime(t) {
  const d = new Date(t)
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString()
    ? time
    : `${d.getDate()}.${d.getMonth() + 1}. ${time}`
}
</script>

<style scoped>
.messages {
  overflow-y: auto;
  padding: 8px 16px 16px;
}

.message-row {
  padding: 2px 12px;
  border-radius: 8px;
  border-left: 4px solid transparent;
}

.message-row.mention {
  background: #fff6d6;
  border-left-color: #fdb927;
}

.system {
  font-style: italic;
}
</style>
