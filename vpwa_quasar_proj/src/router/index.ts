import { defineRouter } from '#q-app'
import { createRouter, createWebHashHistory } from 'vue-router'
import routes from './routes'
import { session } from '@/data/store'

export default defineRouter(() => {
  const router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,
    history: createWebHashHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE),
  })

  // auth guard - only logged-in users can see the app, only guests see login/register
  router.beforeEach((to) => {
    const loggedIn = !!session.nickname
    if (to.matched.some((r) => r.meta.requiresAuth) && !loggedIn) return '/login'
    if (to.matched.some((r) => r.meta.guestOnly) && loggedIn) return '/'
    return true
  })

  return router
})
