import { client } from './client'

export const agreementApi = {
  list: () => client.get('/agreements/'),
  mine: () => client.get('/agreements/my'),
  get: (id) => client.get(`/agreements/${id}`),
  create: (agreement) => client.post('/agreements/', agreement),
  update: (id, agreement) => client.patch(`/agreements/${id}`, agreement),
  terminate: (id) => client.post(`/agreements/${id}/terminate`),
}
