import { client } from './client'

export const paymentApi = {
  list: (params = {}) => client.get('/payments/', { params }),
  mine: () => client.get('/payments/my'),
  get: (id) => client.get(`/payments/${id}`),
  create: (payment) => client.post('/payments/', payment),
  update: (id, payment) => client.patch(`/payments/${id}`, payment),
}
