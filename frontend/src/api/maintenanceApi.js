import { client } from './client'

export const maintenanceApi = {
  list: () => client.get('/maintenance/'),
  mine: () => client.get('/maintenance/my'),
  get: (id) => client.get(`/maintenance/${id}`),
  create: (request) => client.post('/maintenance/', request),
  updateStatus: (id, status) =>
    client.patch(`/maintenance/${id}/status`, { status }),
}
