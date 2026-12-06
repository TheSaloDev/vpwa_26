// Notifications about new messages.
// A system notification is shown only when the app is NOT visible
// (Quasar AppVisibility plugin: https://quasar.dev/quasar-plugins/app-visibility).
import { AppVisibility, Notify } from 'quasar'

export function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    void Notification.requestPermission()
  }
}

export function notificationPermission() {
  return 'Notification' in window ? Notification.permission : 'unsupported'
}

const truncate = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

/**
 * @param ch      channel the message arrived to
 * @param msg     the message { author, text }
 * @param opts    { status, onlyMentions, mentioned }
 */
export function notifyIncoming(ch, msg, { status, onlyMentions, mentioned }) {
  if (status !== 'online') return // DND (and offline) -> no notifications
  if (onlyMentions && !mentioned) return // user wants only messages addressed to them
  if (AppVisibility.appVisible) return // app is visible -> no notification

  const title = `${msg.author} in #${ch.name}`
  const body = truncate(msg.text, 80)

  if (notificationPermission() === 'granted') {
    new Notification(title, { body, tag: `msg-${msg.id}`, icon: 'icons/favicon-128x128.png' })
  } else {
    // fallback when system notifications are not allowed - visible after returning to the app
    Notify.create({ message: body, caption: title, icon: 'notifications', color: 'dark', position: 'top-right' })
  }
}

export function notifyInfo(message) {
  Notify.create({ message, icon: 'sync', color: 'primary', position: 'top-right', timeout: 3000 })
}

const REMOVED_REASONS = {
  banned: 'You were permanently banned from',
  revoked: 'You were removed from',
  deleted: 'The admin deleted the channel',
  inactive: 'Deleted after 30 days without a new message:',
}

/** the channel disappeared from my list (banned / revoked / deleted / inactive) */
export function notifyRemoved(channel, reason) {
  Notify.create({
    message: `${REMOVED_REASONS[reason] || 'You lost access to'} #${channel}`,
    icon: 'info',
    color: 'negative',
    position: 'top-right',
    timeout: 4000,
  })
}
