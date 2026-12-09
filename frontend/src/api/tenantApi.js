import { client } from './client'

export const tenantApi = {
  list: () => client.get('/tenants/'),
  get: (id) => client.get(`/tenants/${id}`),
  create: (tenant) => client.post('/tenants/', tenant),
  update: (id, tenant) => client.patch(`/tenants/${id}`, tenant),
  remove: (id) => client.delete(`/tenants/${id}`),
}
