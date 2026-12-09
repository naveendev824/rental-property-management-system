import { client } from './client'

export const propertyApi = {
  list: () => client.get('/properties/'),
  get: (id) => client.get(`/properties/${id}`),
  create: (property) => client.post('/properties/', property),
  update: (id, property) => client.patch(`/properties/${id}`, property),
  remove: (id) => client.delete(`/properties/${id}`),
}
