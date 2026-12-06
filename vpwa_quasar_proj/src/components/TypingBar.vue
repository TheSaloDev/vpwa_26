<template>
  <div class="typing-bar row items-center no-wrap">
    <template v-if="typers.length">
      <span v-for="(t, i) in typers" :key="t.nick" class="q-mr-xs">
        <!-- click on the nickname shows the text being typed in real time -->
        <a class="nick">
          {{ t.nick }}
          <q-menu anchor="top left" self="bottom left" :offset="[0, 6]">
            <div class="q-pa-sm preview">
              <div class="text-caption text-grey-7">{{ t.nick }} is typing:</div>
              <div class="text-body2">{{ t.text }}<span class="caret">|</span></div>
            </div>
          </q-menu>
        </a>{{ i < typers.length - 1 ? ',' : '' }}
      </span>
      <span>{{ typers.length > 1 ? 'are' : 'is' }} typing</span>
      <span class="dots q-ml-xs"><i></i><i></i><i></i></span>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { typing, session } from '@/data/store'

const props = defineProps({
  channel: { type: Object, required: true },
})

const typers = computed(() =>
  Object.entries(typing[props.channel.name] || {})
    .filter(([nick]) => nick !== session.nickname)
    .map(([nick, text]) => ({ nick, text })),
)
</script>

<style scoped>
.typing-bar {
  height: 24px;
  padding: 0 16px;
  font-size: 12px;
  color: #333;
  background: rgba(255, 255, 255, 0.85);
}

.nick {
  font-weight: bold;
  text-decoration: underline;
  cursor: pointer;
  color: #6a1b9a;
}

.preview {
  max-width: 320px;
  white-space: pre-wrap;
  word-break: break-word;
}

.caret {
  animation: blink 1s steps(1) infinite;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

.dots {
  display: inline-flex;
  gap: 3px;
}

.dots i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #333;
  animation: bounce 1.2s infinite ease-in-out;
}

.dots i:nth-child(2) {
  animation-delay: 0.2s;
}
.dots i:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes bounce {
  0%,
  60%,
  100% {
    transform: translateY(0);
    opacity: 0.4;
  }
  30% {
    transform: translateY(-4px);
    opacity: 1;
  }
}
</style>
