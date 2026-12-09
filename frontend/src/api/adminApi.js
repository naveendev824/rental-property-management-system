import { client } from './client'

export const adminApi = {
  statistics: () => client.get('/admin/statistics'),
  users: () => client.get('/admin/users'),
  owners: () => client.get('/admin/owners'),
  tenants: () => client.get('/admin/tenants'),
  createOwner: (details) => client.post('/admin/owners', details),
  updateUserStatus: (id, is_active) =>
    client.patch(`/admin/users/${id}/status`, { is_active }),
}
