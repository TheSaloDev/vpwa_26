import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { DateTime } from 'luxon'
import User from '#models/user'
import Channel from '#models/channel'
import ChannelUser from '#models/channel_user'
import KickVote from '#models/kick_vote'
import Message from '#models/message'

/**
 * Demo data for presenting the application.
 *   node ace db:seed
 * Every demo user has the password "password".
 */
export default class extends BaseSeeder {
  async run() {
    const people = [
      ['Anna', 'Nováková', 'anna', 'online'],
      ['Peter', 'Horváth', 'peter', 'dnd'],
      ['Mária', 'Kováčová', 'maria', 'offline'],
      ['John', 'Smith', 'john', 'online'],
      ['Eva', 'Tóthová', 'eva', 'online'],
    ] as const

    const users: Record<string, User> = {}
    for (const [firstName, lastName, nickname, status] of people) {
      users[nickname] = await User.updateOrCreate(
        { nickname },
        { firstName, lastName, email: `${nickname}@slaxx.test`, password: 'password', status }
      )
    }
    const { anna, peter, maria, john, eva } = users

    const channel = async (
      name: string,
      admin: User,
      isPrivate: boolean,
      members: User[],
      invited: User[] = [],
      lastActivityAt = DateTime.now()
    ) => {
      const existing = await Channel.findBy('name', name)
      if (existing) return existing
      const ch = await Channel.create({ name, isPrivate, adminId: admin.id, lastActivityAt })
      for (const m of members) {
        await ChannelUser.create({ channelId: ch.id, userId: m.id, state: 'member' })
      }
      for (const i of invited) {
        await ChannelUser.create({
          channelId: ch.id,
          userId: i.id,
          state: 'invited',
          invitedById: admin.id,
        })
      }
      return ch
    }

    const general = await channel('general', anna, false, [anna, peter, maria, john, eva])
    const team = await channel('team-alpha', peter, true, [peter, eva], [anna])
    await channel('random', john, false, [john, eva])
    // older than 30 days -> deleted by the cleanup job right after the server starts
    await channel(
      'old-archive',
      peter,
      false,
      [peter, anna],
      [],
      DateTime.now().minus({ days: 45 })
    )

    // two kick votes against john in #general -> the third /kick john bans him
    for (const voter of [peter, eva]) {
      await KickVote.firstOrCreate({ channelId: general.id, targetId: john.id, voterId: voter.id })
    }

    if ((await Message.query().where('channel_id', general.id).first()) === null) {
      const texts = [
        'Hi everyone!',
        'Did anybody finish the assignment?',
        'Lunch at 12?',
        'I pushed the fix to the repo',
        '@anna can you review my PR?',
        'Meeting moved to 15:00',
        'Thanks!',
        'Good morning',
      ]
      const authors = [anna, peter, john, eva, maria]
      // 120 messages to demonstrate the infinite scroll
      for (let i = 0; i < 120; i++) {
        await Message.create({
          channelId: general.id,
          userId: authors[i % authors.length].id,
          content: `${texts[i % texts.length]} (#${i + 1})`,
          createdAt: DateTime.now().minus({ minutes: (120 - i) * 7 }),
        })
      }
      await Message.create({ channelId: team.id, userId: peter.id, content: 'Private stuff here' })
    }
  }
}
