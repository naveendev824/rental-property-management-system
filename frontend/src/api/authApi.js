import { client } from './client'

export const authApi = {
  login: (credentials) =>
    client.post('/auth/login', credentials, { skipAuth: true }),
  register: (details) =>
    client.post('/auth/register', details, { skipAuth: true }),
  profile: () => client.get('/auth/profile'),
  logout: (refreshToken) =>
    client.post(
      '/auth/logout',
      { refresh_token: refreshToken },
      { skipAuth: true }
    ),
}
