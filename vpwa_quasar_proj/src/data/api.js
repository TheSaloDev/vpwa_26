// Small wrapper around fetch() for the AdonisJS REST API.
// The access token from login/registration is kept in localStorage and sent
// in the "Authorization: Bearer <token>" header with every request.

export const API_URL = import.meta.env.API_URL || 'http://localhost:3333'

const TOKEN_KEY = 'token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY)

class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

/**
 * Error body from AdonisJS is either { message } (our ChannelError)
 * or { errors: [{ message, field }] } (validation, auth).
 */
function errorMessage(data, status) {
  if (data?.message) return data.message
  if (Array.isArray(data?.errors) && data.errors.length) return data.errors[0].message
  return `Request failed (${status})`
}

async function api(method, path, body) {
  let res
  try {
    const options = {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      },
    }
    // only POST / PATCH carry a JSON body (GET and DELETE must not have one)
    if (body) options.body = JSON.stringify(body)
    res = await fetch(`${API_URL}/api${path}`, options)
  } catch {
    throw new ApiError('Cannot reach the server', 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(errorMessage(data, res.status), res.status)
  return data
}

export const get = (path) => api('GET', path)
export const post = (path, body) => api('POST', path, body ?? {})
export const patch = (path, body) => api('PATCH', path, body)
export const del = (path) => api('DELETE', path)
