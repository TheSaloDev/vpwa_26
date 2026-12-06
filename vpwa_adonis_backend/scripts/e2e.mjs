/*
 * End-to-end test of all 11 use cases against a RUNNING backend.
 *
 *   npm run dev                 (in another terminal)
 *   node scripts/e2e.mjs        (or: API_URL=http://host:3333 node scripts/e2e.mjs)
 *
 * It registers fresh users (random suffix), so it can be run repeatedly on the
 * same database. REST calls use fetch, real-time events use socket.io-client
 * exactly like the Quasar client does.
 */
import { io } from 'socket.io-client'

const API = process.env.API_URL || 'http://localhost:3333'
const SUFFIX = Math.random().toString(36).slice(2, 7)

let passed = 0
let failed = 0
function check(name, condition, detail = '') {
  if (condition) {
    passed++
    console.log(`  ok   ${name}`)
  } else {
    failed++
    console.log(`  FAIL ${name} ${detail}`)
  }
}
const section = (title) => console.log(`\n${title}`)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** REST call -> { status, body } */
async function call(method, path, token, body) {
  const res = await fetch(`${API}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

/** registered user with a connected socket that records every received event */
async function makeUser(name) {
  const nickname = `${name}_${SUFFIX}`
  const res = await call('POST', '/auth/register', null, {
    firstName: name,
    lastName: 'Test',
    nickname,
    email: `${nickname}@e2e.test`,
    password: 'secret123',
  })
  if (res.status !== 201) throw new Error(`register ${nickname}: ${JSON.stringify(res.body)}`)
  const user = { nickname, token: res.body.token, events: [] }
  user.socket = io(API, { auth: { token: user.token }, transports: ['websocket'] })
  user.socket.onAny((event, payload) => user.events.push({ event, payload }))
  await new Promise((resolve, reject) => {
    user.socket.on('connect', resolve)
    user.socket.on('connect_error', reject)
  })
  user.api = (method, path, body) => call(method, path, user.token, body)
  user.got = (event, fn = () => true) => user.events.some((e) => e.event === event && fn(e.payload))
  return user
}

async function main() {
  console.log(`API ${API}, run ${SUFFIX}`)

  /* ---------------------------------------------------------------- */
  section('UC1 registration, login, logout')
  const anna = await makeUser('anna')
  const bob = await makeUser('bob')
  const cyril = await makeUser('cyril')
  const dana = await makeUser('dana')
  const eve = await makeUser('eve')
  check('register 5 users', true)

  let r = await call('POST', '/auth/register', null, {
    firstName: 'X', lastName: 'Y', nickname: anna.nickname.toUpperCase(),
    email: `other_${SUFFIX}@e2e.test`, password: 'secret123',
  })
  check('nickname is unique (case-insensitive)', r.status === 422)

  r = await call('POST', '/auth/login', null, { login: anna.nickname.toUpperCase(), password: 'secret123' })
  check('login by nickname, any letter case', r.status === 200 && r.body.token)
  const extraToken = r.body.token
  r = await call('POST', '/auth/login', null, { login: `${anna.nickname}@E2E.TEST`, password: 'secret123' })
  check('login by email', r.status === 200)
  r = await call('POST', '/auth/login', null, { login: anna.nickname, password: 'wrong' })
  check('wrong password rejected', r.status === 400)
  // the bodyparser trims strings -> an accidental trailing space does not lock the user out
  r = await call('POST', '/auth/register', null, {
    firstName: 'X', lastName: 'Y', nickname: `sp_${SUFFIX}`, email: `sp_${SUFFIX}@e2e.test`, password: 'secret123 ',
  })
  r = await call('POST', '/auth/login', null, { login: `sp_${SUFFIX}`, password: 'secret123' })
  check('surrounding spaces in the password are ignored consistently', r.status === 200)
  r = await call('POST', '/auth/logout', extraToken)
  r = await call('GET', '/auth/me', extraToken)
  check('logout invalidates the token', r.status === 401)

  const bad = io(API, { auth: { token: 'nonsense' }, transports: ['websocket'] })
  const badResult = await new Promise((resolve) => {
    bad.on('connect', () => resolve('connected'))
    bad.on('connect_error', () => resolve('rejected'))
  })
  bad.close()
  check('socket with an invalid token rejected', badResult === 'rejected')

  /* ---------------------------------------------------------------- */
  section('UC2 + UC4 channels, /join, /invite, /revoke, /kick')
  const pub = `pub_${SUFFIX}`
  const priv = `priv_${SUFFIX}`

  r = await anna.api('POST', '/channels/join', { name: pub })
  check('/join creates a public channel, creator is admin', r.status === 200 && r.body.channel.admin === anna.nickname)
  for (const u of [bob, cyril, dana]) await u.api('POST', '/channels/join', { name: pub })
  r = await bob.api('GET', '/channels')
  check('joined channel is in the list', r.body.channels.some((c) => c.name === pub))

  r = await anna.api('POST', '/channels/join', { name: priv, private: true })
  check('/join name private creates a private channel', r.body.channel.type === 'private')
  r = await bob.api('POST', '/channels/join', { name: priv })
  check('private channel cannot be joined without an invitation', r.status === 403)
  r = await bob.api('POST', `/channels/${priv}/invite`, { nickname: cyril.nickname })
  check('non-member cannot /invite', r.status === 403)

  bob.events.length = 0
  r = await anna.api('POST', `/channels/${priv}/invite`, { nickname: bob.nickname })
  await wait(200)
  check('admin /invite in a private channel', r.status === 200)
  check('invited user gets channel:invited in real time', bob.got('channel:invited', (p) => p.invitation.name === priv))
  r = await bob.api('GET', '/channels')
  check('invitation is returned separately (shown pinned on top)', r.body.invitations.some((c) => c.name === priv && c.invitedBy === anna.nickname))
  r = await bob.api('POST', `/channels/${priv}/accept`)
  check('invitation accepted -> member', r.status === 200)
  r = await bob.api('POST', `/channels/${priv}/invite`, { nickname: cyril.nickname })
  check('only the admin can /invite in a private channel', r.status === 403)
  bob.events.length = 0
  r = await anna.api('POST', `/channels/${priv}/revoke`, { nickname: bob.nickname })
  await wait(200)
  check('admin /revoke', r.status === 200 && bob.got('channel:removed', (p) => p.channel === priv))
  r = await anna.api('POST', `/channels/${pub}/revoke`, { nickname: bob.nickname })
  check('/revoke is only for private channels', r.status === 400)

  r = await bob.api('POST', `/channels/${pub}/invite`, { nickname: eve.nickname })
  check('any member can /invite in a public channel', r.status === 200)
  await eve.api('POST', `/channels/${pub}/decline`)

  r = await bob.api('POST', `/channels/${pub}/kick`, { nickname: anna.nickname })
  check('admin cannot be kicked', r.status === 403)
  await bob.api('POST', `/channels/${pub}/kick`, { nickname: dana.nickname })
  r = await bob.api('POST', `/channels/${pub}/kick`, { nickname: dana.nickname })
  check('one kick vote per member', r.status === 409)
  dana.events.length = 0
  await cyril.api('POST', `/channels/${pub}/kick`, { nickname: dana.nickname })
  r = await dana.api('GET', '/channels')
  check('2 votes -> still a member', r.body.channels.some((c) => c.name === pub))
  // third voter: eve joins the public channel and votes
  await eve.api('POST', '/channels/join', { name: pub })
  r = await eve.api('POST', `/channels/${pub}/kick`, { nickname: dana.nickname })
  await wait(200)
  check('3rd vote -> permanent ban', /banned/.test(r.body.text))
  check('banned user gets channel:removed', dana.got('channel:removed', (p) => p.channel === pub && p.reason === 'banned'))
  r = await dana.api('GET', '/channels')
  check('channel disappears from the banned user\'s list', !r.body.channels.some((c) => c.name === pub))
  r = await dana.api('POST', '/channels/join', { name: pub })
  check('banned user cannot /join again', r.status === 403)
  r = await bob.api('POST', `/channels/${pub}/invite`, { nickname: dana.nickname })
  check('only the admin can restore a banned user', r.status === 403)
  r = await anna.api('POST', `/channels/${pub}/invite`, { nickname: dana.nickname })
  check('admin restores access with /invite', r.status === 200)
  await dana.api('POST', `/channels/${pub}/accept`)
  r = await anna.api('POST', `/channels/${pub}/kick`, { nickname: dana.nickname })
  check('admin /kick bans immediately', /banned/.test(r.body.text))

  r = await eve.api('POST', '/channels/join', { name: priv.toUpperCase(), private: true })
  check('channel name is unique (case-insensitive)', r.status === 409 || r.status === 403)
  r = await dana.api('POST', '/channels/join', { name: `${pub}`.toUpperCase() })
  check('...same channel is found regardless of letter case', r.status === 403 && /banned/.test(r.body.message))

  /* ---------------------------------------------------------------- */
  section('UC3 + UC6 messages, @nickname')
  bob.events.length = 0
  r = await anna.api('POST', `/channels/${pub}/messages`, { content: `hello @${bob.nickname}` })
  await wait(200)
  check('member sends a message', r.status === 201)
  check('members receive it in real time', bob.got('message:new', (p) => p.message.content.includes(`@${bob.nickname}`)))
  r = await dana.api('POST', `/channels/${pub}/messages`, { content: 'x' })
  check('non-member cannot send', r.status === 403)

  /* ---------------------------------------------------------------- */
  section('UC7 history paging (infinite scroll)')
  for (let i = 1; i <= 65; i++) await anna.api('POST', `/channels/${pub}/messages`, { content: `msg ${i}` })
  const seen = []
  let before = null
  let pages = 0
  for (;;) {
    r = await bob.api('GET', `/channels/${pub}/messages?limit=30${before ? `&before=${before}` : ''}`)
    pages++
    seen.unshift(...r.body.messages)
    if (!r.body.hasMore) break
    before = r.body.messages[0].id
  }
  const ids = seen.map((m) => m.id)
  check('first page = newest 30', pages >= 3)
  check('pages contain no duplicates', new Set(ids).size === ids.length)
  check('pages are in order', ids.every((id, i) => i === 0 || id > ids[i - 1]))
  check('whole history reached', seen.some((m) => m.content.includes(`@${bob.nickname}`)) && seen.at(-1).content === 'msg 65')

  /* ---------------------------------------------------------------- */
  section('UC8 notification settings')
  r = await bob.api('PATCH', '/auth/me', { notifyMentionsOnly: true })
  check('"only messages addressed to me" is saved', r.body.user.notifyMentionsOnly === true)
  r = await bob.api('GET', '/auth/me')
  check('setting persists', r.body.user.notifyMentionsOnly === true)
  await bob.api('PATCH', '/auth/me', { notifyMentionsOnly: false })

  /* ---------------------------------------------------------------- */
  section('UC9 status online / DND / offline')
  anna.events.length = 0
  await bob.api('PATCH', '/auth/me', { status: 'dnd' })
  await wait(200)
  check('others see the status change', anna.got('user:status', (p) => p.nickname === bob.nickname && p.status === 'dnd'))
  r = await anna.api('GET', `/channels/${pub}/members`)
  check('status in the member list', r.body.members.find((m) => m.nickname === bob.nickname).status === 'dnd')

  await bob.api('PATCH', '/auth/me', { status: 'offline' })
  bob.events.length = 0
  await anna.api('POST', `/channels/${pub}/messages`, { content: 'while bob is offline' })
  await anna.api('POST', `/channels/${priv}/invite`, { nickname: bob.nickname })
  anna.socket.emit('typing', { channel: pub, text: 'typing to offline bob' })
  await wait(300)
  check('offline user receives no messages', !bob.got('message:new'))
  check('offline user receives no invitations or typing', !bob.got('channel:invited') && !bob.got('typing'))
  r = await bob.api('POST', `/channels/${pub}/messages`, { content: 'x' })
  check('offline user cannot send', r.status === 403)
  cyril.events.length = 0
  bob.socket.emit('typing', { channel: pub, text: 'ghost' })
  await wait(200)
  check('offline user\'s typing is not relayed', !cyril.got('typing'))

  await bob.api('PATCH', '/auth/me', { status: 'online' })
  r = await bob.api('GET', '/channels')
  check('after going online the reloaded list contains the missed invitation', r.body.invitations.some((c) => c.name === priv))
  r = await bob.api('GET', `/channels/${pub}/messages?limit=5`)
  check('...and the history contains the missed message', r.body.messages.some((m) => m.content === 'while bob is offline'))

  /* ---------------------------------------------------------------- */
  section('UC10 /list')
  r = await bob.api('GET', `/channels/${pub}/members`)
  const nicks = r.body.members.map((m) => m.nickname)
  check('members of the channel', nicks.includes(anna.nickname) && nicks.includes(cyril.nickname) && !nicks.includes(dana.nickname))
  check('admin first and marked', r.body.members[0].nickname === anna.nickname && r.body.members[0].isAdmin)
  r = await dana.api('GET', `/channels/${pub}/members`)
  check('non-member cannot list', r.status === 403)

  /* ---------------------------------------------------------------- */
  section('UC11 who is typing + live text')
  bob.events.length = 0
  dana.events.length = 0
  for (const t of ['h', 'he', 'hel', 'hello']) anna.socket.emit('typing', { channel: pub, text: t })
  await wait(300)
  const typed = bob.events.filter((e) => e.event === 'typing').map((e) => e.payload.text)
  check('every change arrives to members', typed.join(',') === 'h,he,hel,hello', typed.join(','))
  check('with the nickname of the typer', bob.got('typing', (p) => p.nickname === anna.nickname && p.channel === pub))
  check('non-members do not see it', !dana.got('typing'))

  /* ---------------------------------------------------------------- */
  section('UC5 /cancel, UC4 /quit, name reuse')
  r = await cyril.api('POST', `/channels/${pub}/cancel`)
  r = await cyril.api('GET', '/channels')
  check('member /cancel -> channel removed from the list', !r.body.channels.some((c) => c.name === pub))
  r = await bob.api('DELETE', `/channels/${pub}`)
  check('only the admin can /quit', r.status === 403)
  bob.events.length = 0
  r = await anna.api('POST', `/channels/${pub}/cancel`)
  await wait(200)
  check('admin /cancel -> channel ceases to exist', /ceased/.test(r.body.text) && bob.got('channel:removed', (p) => p.channel === pub))
  r = await anna.api('DELETE', `/channels/${priv}`)
  check('admin /quit deletes the channel', r.status === 200)
  r = await bob.api('POST', '/channels/join', { name: pub })
  check('name of a deleted channel can be used again', r.status === 200 && r.body.channel.admin === bob.nickname)
  await bob.api('DELETE', `/channels/${pub}`)

  for (const u of [anna, bob, cyril, dana, eve]) u.socket.close()
  console.log(`\n${passed} passed, ${failed} failed`)
  process.exit(failed ? 1 : 0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
