// Client state of the application + all calls to the AdonisJS backend.
// REST API (src/data/api.js) is used for actions, Socket.IO (src/data/socket.js)
// delivers real-time events from the server.
// Every rule (who can invite / kick / delete ...) is checked on the server,
// the client only shows the result.
import { reactive } from 'vue'
import { get, post, patch, del, setToken, getToken } from './api'
import { connectSocket, disconnectSocket, emit } from './socket'
import { notifyIncoming, notifyInfo, notifyRemoved } from './notifications'

export const STATUSES = {
  online: { label: 'Online', color: 'positive' },
  dnd: { label: 'Do not disturb', color: 'negative' },
  offline: { label: 'Offline', color: 'grey' },
}

const PAGE = 30

/* ------------------------------------------------------------------ */
/* Reactive state - the components only display it                    */
/* ------------------------------------------------------------------ */

export const session = reactive({
  // nickname is cached so the router guard works right after a page reload
  nickname: getToken() ? localStorage.getItem('nickname') || '' : '',
  status: 'online',
  onlyMentions: false,
  user: null,
})

/* channels I am a member of */
export const channels = reactive([])
/* pending invitations - highlighted and pinned to the top of the list */
export const invitations = reactive([])
/* typing[channelName][nick] = text currently being typed */
export const typing = reactive({})
/* statuses of other users, nickname -> status */
const userStatuses = reactive({})

/* ------------------------------------------------------------------ */
/* Session (use case 1)                                                */
/* ------------------------------------------------------------------ */

function applyUser(user) {
  session.user = user
  session.nickname = user.nickname
  session.status = user.status
  session.onlyMentions = !!user.notifyMentionsOnly
  localStorage.setItem('nickname', user.nickname)
}

function clearSession() {
  disconnectSocket()
  setToken(null)
  localStorage.removeItem('nickname')
  session.nickname = ''
  session.user = null
  channels.splice(0)
  invitations.splice(0)
  Object.keys(typing).forEach((k) => delete typing[k])
  Object.keys(userStatuses).forEach((k) => delete userStatuses[k])
  started = false
}

/** @returns error message or null */
export async function register(data) {
  try {
    const res = await post('/auth/register', data)
    setToken(res.token)
    applyUser(res.user)
    await initSession()
    return null
  } catch (e) {
    return e.message
  }
}

/** login = nickname or email */
export async function login(loginName, password) {
  try {
    const res = await post('/auth/login', { login: loginName, password })
    setToken(res.token)
    applyUser(res.user)
    await initSession()
    return null
  } catch (e) {
    return e.message
  }
}

export async function logout() {
  try {
    await post('/auth/logout')
  } catch {
    // token already invalid - nothing to do
  }
  clearSession()
}

/* ------------------------------------------------------------------ */
/* Status + notification settings                                      */
/* ------------------------------------------------------------------ */

export function memberStatus(nick) {
  if (nick === session.nickname) return session.status
  return userStatuses[nick] || 'offline'
}

export async function setStatus(value) {
  const wasOffline = session.status === 'offline'
  try {
    const res = await patch('/auth/me', { status: value })
    applyUser(res.user)
    if (wasOffline && value !== 'offline') {
      // offline users do not receive messages -> after going online the channels are reloaded
      await loadChannels()
      notifyInfo('Channels updated')
    }
  } catch (e) {
    notifyInfo(e.message)
  }
}

export async function setOnlyMentions(v) {
  try {
    const res = await patch('/auth/me', { notifyMentionsOnly: v })
    applyUser(res.user)
  } catch (e) {
    notifyInfo(e.message)
  }
}

/* ------------------------------------------------------------------ */
/* Channels (use case 2)                                               */
/* ------------------------------------------------------------------ */

export function findChannel(name) {
  if (!name) return undefined
  const n = String(name).toLowerCase()
  return channels.find((c) => c.name.toLowerCase() === n)
}

export const isAdmin = (ch) => ch?.admin === session.nickname

export function isMentionOf(text, nick) {
  if (!nick) return false
  const esc = nick.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|\\s)@${esc}(?=$|[\\s.,!?;:])`, 'i').test(text)
}

/** server channel -> client channel object (members/messages are loaded lazily) */
function toChannel(c) {
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    admin: c.admin,
    members: [],
    membersLoaded: false,
    messages: [],
    loaded: false,
    hasMore: true,
  }
}

function addChannel(c) {
  const existing = findChannel(c.name)
  if (existing) return existing
  channels.unshift(toChannel(c))
  return channels[0]
}

function removeChannel(name) {
  const n = name.toLowerCase()
  const i = channels.findIndex((c) => c.name.toLowerCase() === n)
  if (i !== -1) channels.splice(i, 1)
  const j = invitations.findIndex((c) => c.name.toLowerCase() === n)
  if (j !== -1) invitations.splice(j, 1)
  delete typing[name]
}

async function loadChannels() {
  const res = await get('/channels')
  channels.splice(0, channels.length, ...res.channels.map(toChannel))
  invitations.splice(0, invitations.length, ...res.invitations)
}

let started = false
/** After login / page reload: verify the token, load channels, connect the socket */
export async function initSession() {
  if (started || !getToken()) return
  started = true
  try {
    const me = await get('/auth/me')
    applyUser(me.user)
    await loadChannels()
    connectSocket(socketHandlers)
  } catch (e) {
    started = false
    if (e.status === 401) clearSession()
    else notifyInfo(e.message)
  }
}

/* ------------------------------------------------------------------ */
/* Channel operations (UI buttons + command line)                      */
/* Every function returns { ok, text, go? } - go = channel to open      */
/* ------------------------------------------------------------------ */

const ok = (text, go) => ({ ok: true, text, go })
const err = (text) => ({ ok: false, text })
const noChannel = () => err('Open a channel first')
const enc = encodeURIComponent

/** wraps an API call, errors from the server become { ok: false, text } */
async function run(fn) {
  try {
    return await fn()
  } catch (e) {
    return err(e.message)
  }
}

/** /join channelName [private] - joins a public channel or creates a new one */
export function joinChannel(name, makePrivate = false) {
  if (!name) return Promise.resolve(err('Usage: /join channelName [private]'))
  return run(async () => {
    const res = await post('/channels/join', { name, private: makePrivate })
    const i = invitations.findIndex((c) => c.id === res.channel.id)
    if (i !== -1) invitations.splice(i, 1)
    const ch = addChannel(res.channel)
    return ok(res.text, ch.name)
  })
}

export function acceptInvite(inv) {
  return run(async () => {
    const res = await post(`/channels/${enc(inv.name)}/accept`)
    const i = invitations.indexOf(inv)
    if (i !== -1) invitations.splice(i, 1)
    const ch = addChannel(res.channel)
    return ok(res.text, ch.name)
  })
}

export function declineInvite(inv) {
  return run(async () => {
    const res = await post(`/channels/${enc(inv.name)}/decline`)
    const i = invitations.indexOf(inv)
    if (i !== -1) invitations.splice(i, 1)
    return ok(res.text)
  })
}

export function inviteUser(ch, nick) {
  if (!ch) return Promise.resolve(noChannel())
  if (!nick) return Promise.resolve(err('Usage: /invite nickName'))
  return run(async () => ok((await post(`/channels/${enc(ch.name)}/invite`, { nickname: nick })).text))
}

export function revokeUser(ch, nick) {
  if (!ch) return Promise.resolve(noChannel())
  if (!nick) return Promise.resolve(err('Usage: /revoke nickName'))
  return run(async () => ok((await post(`/channels/${enc(ch.name)}/revoke`, { nickname: nick })).text))
}

export function kickUser(ch, nick) {
  if (!ch) return Promise.resolve(noChannel())
  if (!nick) return Promise.resolve(err('Usage: /kick nickName'))
  return run(async () => ok((await post(`/channels/${enc(ch.name)}/kick`, { nickname: nick })).text))
}

/* /quit - admin deletes the channel */
export function quitChannel(ch) {
  if (!ch) return Promise.resolve(noChannel())
  return run(async () => {
    const res = await del(`/channels/${enc(ch.name)}`)
    removeChannel(ch.name)
    return ok(res.text)
  })
}

/* /cancel - leave; if the admin leaves, the channel ceases to exist */
export function cancelMembership(ch) {
  if (!ch) return Promise.resolve(noChannel())
  return run(async () => {
    const res = await post(`/channels/${enc(ch.name)}/cancel`)
    removeChannel(ch.name)
    return ok(res.text)
  })
}

export async function loadMembers(ch) {
  const res = await get(`/channels/${enc(ch.name)}/members`)
  setMembers(ch, res.members)
  return res.members
}

function setMembers(ch, members) {
  ch.members = members.map((m) => m.nickname)
  ch.membersLoaded = true
  for (const m of members) userStatuses[m.nickname] = m.status
}

/* /list */
export function listMembers(ch) {
  if (!ch) return Promise.resolve(noChannel())
  return run(async () => {
    const members = await loadMembers(ch)
    const lines = members.map(
      (m) => `  ${m.nickname}${m.isAdmin ? ' (admin)' : ''} - ${STATUSES[memberStatus(m.nickname)].label}`,
    )
    return ok([`Members of #${ch.name} (${members.length}):`, ...lines].join('\n'))
  })
}

/* ------------------------------------------------------------------ */
/* Messages (use cases 3, 6, 7)                                        */
/* ------------------------------------------------------------------ */

/** server message -> the shape used by the components */
function toMessage(m) {
  return { id: m.id, author: m.author, text: m.content, time: m.createdAt, system: m.system }
}

/** merges messages into the channel (no duplicates, ordered by id) */
function mergeMessages(ch, list) {
  const known = new Set(ch.messages.map((m) => m.id))
  const fresh = list.filter((m) => !known.has(m.id))
  if (!fresh.length) return
  ch.messages = [...ch.messages, ...fresh].sort((a, b) => a.id - b.id)
}

/** first page (newest messages) */
export async function loadMessages(ch) {
  const res = await get(`/channels/${enc(ch.name)}/messages?limit=${PAGE}`)
  mergeMessages(ch, res.messages.map(toMessage))
  ch.hasMore = res.hasMore
  ch.loaded = true
}

/** older page - infinite scroll; returns true when everything is loaded */
export async function loadOlderMessages(ch) {
  const oldest = ch.messages[0]?.id
  const query = oldest ? `&before=${oldest}` : ''
  const res = await get(`/channels/${enc(ch.name)}/messages?limit=${PAGE}${query}`)
  mergeMessages(ch, res.messages.map(toMessage))
  ch.hasMore = res.hasMore
  return !ch.hasMore
}

export function sendMessage(ch, text) {
  if (!ch) return Promise.resolve(err('Open a channel first to send a message'))
  return run(async () => {
    const res = await post(`/channels/${enc(ch.name)}/messages`, { content: text })
    mergeMessages(ch, [toMessage(res.message)])
    return ok(null)
  })
}

/**
 * What I am typing is sent to the other members (use case 11).
 * Throttled: at most one event per TYPING_INTERVAL ms, but the latest text is always
 * sent at the end, so the live preview still ends up showing exactly what is typed.
 * Clearing the text (message sent / input emptied) is sent immediately.
 */
const TYPING_INTERVAL = 150
let typingLastSent = 0
let typingPending = null // { channel, text } waiting for the next slot
let typingTimer = null

function flushTyping() {
  typingTimer = null
  if (!typingPending) return
  emit('typing', typingPending)
  typingPending = null
  typingLastSent = Date.now()
}

export function sendTyping(ch, text) {
  if (!ch || session.status === 'offline') return
  typingPending = { channel: ch.name, text }
  const wait = TYPING_INTERVAL - (Date.now() - typingLastSent)
  if (!text || wait <= 0) {
    clearTimeout(typingTimer)
    flushTyping()
  } else if (!typingTimer) {
    typingTimer = setTimeout(flushTyping, wait)
  }
}

/* ------------------------------------------------------------------ */
/* Real-time events from the server                                    */
/* ------------------------------------------------------------------ */

const typingTimers = {}

function setTyping(channel, nick, text) {
  const key = `${channel}/${nick}`
  clearTimeout(typingTimers[key])
  if (!text) {
    if (typing[channel]) delete typing[channel][nick]
    return
  }
  if (!typing[channel]) typing[channel] = {}
  typing[channel][nick] = text
  // nobody types for 5 s -> hide (e.g. the other user closed the tab)
  typingTimers[key] = setTimeout(() => setTyping(channel, nick, ''), 5000)
}

const socketHandlers = {
  'message:new': ({ channel, message }) => {
    const ch = findChannel(channel)
    if (!ch) return
    const msg = toMessage(message)
    mergeMessages(ch, [msg])
    // no notification for system messages and my own messages (e.g. from another tab)
    if (msg.system || msg.author === session.nickname) return
    setTyping(ch.name, msg.author, '')
    notifyIncoming(ch, msg, {
      status: session.status,
      onlyMentions: session.onlyMentions,
      mentioned: isMentionOf(msg.text, session.nickname),
    })
  },

  'channel:invited': ({ invitation }) => {
    if (!invitations.some((c) => c.id === invitation.id)) invitations.unshift(invitation)
    notifyInfo(`${invitation.invitedBy} invited you to #${invitation.name}`)
  },

  'channel:removed': ({ channel, reason }) => {
    if (!findChannel(channel) && !invitations.some((c) => c.name === channel)) return
    removeChannel(channel)
    notifyRemoved(channel, reason)
  },

  'channel:members': ({ channel, members }) => {
    const ch = findChannel(channel)
    if (ch) setMembers(ch, members)
  },

  'user:status': ({ nickname, status }) => {
    userStatuses[nickname] = status
  },

  typing: ({ channel, nickname, text }) => setTyping(channel, nickname, text),
}
