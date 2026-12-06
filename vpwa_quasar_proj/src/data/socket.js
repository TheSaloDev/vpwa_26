// Socket.IO connection to the backend - the server pushes new messages,
// invitations, member/status changes and typing over it.
// https://socket.io/docs/v4/client-api/
import { io } from 'socket.io-client'
import { API_URL, getToken } from './api'

let socket = null

/** @param handlers  { eventName: (payload) => void } */
export function connectSocket(handlers) {
  disconnectSocket()
  socket = io(API_URL, {
    // the same access token as for the REST API
    auth: { token: getToken() },
    transports: ['websocket'],
  })
  for (const [event, handler] of Object.entries(handlers)) socket.on(event, handler)
}

export function disconnectSocket() {
  if (socket) socket.disconnect()
  socket = null
}

export function emit(event, payload) {
  if (socket?.connected) socket.emit(event, payload)
}
