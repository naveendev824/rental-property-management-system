import { useCallback, useEffect, useMemo, useState } from 'react'
import { agreementApi } from '../../api/agreementApi'
import { getApiError } from '../../api/client'
import { maintenanceApi } from '../../api/maintenanceApi'
import {
  Button,
  DataTable,
  ErrorBanner,
  Field,
  FilterBar,
  Icon,
  IconButton,
  LoadingBlock,
  Modal,
  PageHeader,
  SearchInput,
  SelectField,
  StatusBadge,
  TextAreaField,
  formatDate,
  useDisclosure,
} from '../../components/common'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'

const priorities = ['Low', 'Medium', 'High', 'Urgent']
const ownerStatuses = ['In Progress', 'Completed', 'Rejected']
const blankRequest = { agreement_id: '', title: '', description: '', priority: 'Medium' }

function isCurrentAgreement(agreement) {
  const today = new Date().toISOString().slice(0, 10)
  return agreement.status === 'Active' && agreement.start_date <= today && agreement.end_date >= today
}

export function MaintenancePage() {
  const { user } = useAuth()
  const isTenant = user?.role === 'Tenant'
  const [requests, setRequests] = useState([])
  const [agreements, setAgreements] = useState([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(blankRequest)
  const [saving, setSaving] = useState(false)
  const [details, setDetails] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)
  const createModal = useDisclosure()
  const detailsModal = useDisclosure()
  const notify = useToast()

  const loadRequests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (isTenant) {
        const [requestResponse, agreementResponse] = await Promise.all([
          maintenanceApi.mine(),
          agreementApi.mine(),
        ])
        setRequests(requestResponse.data)
        setAgreements(agreementResponse.data)
      } else {
        const { data } = await maintenanceApi.list()
        setRequests(data)
      }
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [isTenant])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  const visibleRequests = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return requests.filter((request) => {
      const matchesQuery = !needle || [
        request.title,
        request.description,
        request.status,
        request.property_id,
        request.tenant_id,
        request.agreement_id,
      ].some((value) => String(value || '').toLowerCase().includes(needle))
      return matchesQuery
        && (!statusFilter || request.status === statusFilter)
        && (!priorityFilter || request.priority === priorityFilter)
    })
  }, [requests, query, statusFilter, priorityFilter])

  async function createRequest(event) {
    event.preventDefault()
    setSaving(true)
    try {
      await maintenanceApi.create({
        ...form,
        agreement_id: Number(form.agreement_id),
      })
      notify('Maintenance request submitted.')
      setForm(blankRequest)
      createModal.hide()
      await loadRequests()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function openDetails(request) {
    detailsModal.show()
    setDetailsLoading(true)
    setDetails(null)
    try {
      const { data } = await maintenanceApi.get(request.id)
      setDetails(data)
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
      detailsModal.hide()
    } finally {
      setDetailsLoading(false)
    }
  }

  async function changeStatus(request, status) {
    if (!status || status === request.status) return
    setUpdatingId(request.id)
    try {
      await maintenanceApi.updateStatus(request.id, status)
      notify(`Request marked ${status.toLowerCase()}.`)
      await loadRequests()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setUpdatingId(null)
    }
  }

  const columns = [
    {
      key: 'title',
      label: 'REQUEST',
      render: (request) => (
        <div className="table-person">
          <span className="table-avatar table-avatar-maintenance"><Icon name="wrench" size={16} /></span>
          <span><strong>{request.title}</strong><small>Request #{request.id}</small></span>
        </div>
      ),
    },
    { key: 'property_id', label: 'PROPERTY', render: (request) => `Property #${request.property_id}` },
    ...(!isTenant ? [{ key: 'tenant_id', label: 'TENANT', render: (request) => `Tenant #${request.tenant_id}` }] : []),
    { key: 'priority', label: 'PRIORITY', render: (request) => <StatusBadge status={request.priority} /> },
    { key: 'status', label: 'STATUS', render: (request) => <StatusBadge status={request.status} /> },
    { key: 'created_at', label: 'SUBMITTED', render: (request) => formatDate(request.created_at) },
    {
      key: 'actions',
      label: '',
      render: (request) => (
        <div className="row-actions">
          <IconButton label="View maintenance request" icon="file" onClick={() => openDetails(request)} />
          {!isTenant && (
            <SelectField
              id={`request-status-${request.id}`}
              label="Update status"
              value={request.status}
              disabled={updatingId === request.id}
              onChange={(event) => changeStatus(request, event.target.value)}
            >
              <option value={request.status}>{request.status}</option>
              {ownerStatuses.filter((status) => status !== request.status).map((status) => <option key={status}>{status}</option>)}
            </SelectField>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow={isTenant ? 'YOUR HOME' : 'PROPERTY CARE'}
        title={isTenant ? 'Maintenance requests' : 'Maintenance'}
        description={isTenant
          ? 'Let your property owner know when something needs attention.'
          : 'Review and follow up on maintenance requests across your properties.'}
        action={isTenant && (
          <Button onClick={() => { setForm(blankRequest); createModal.show() }}>
            <Icon name="plus" size={17} /> New request
          </Button>
        )}
      />
      <section className="panel">
        <FilterBar>
          <SearchInput value={query} onChange={setQuery} placeholder="Search requests or property" />
          <SelectField id="maintenance-status" label="Status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            {['Submitted', 'In Progress', 'Completed', 'Rejected'].map((status) => <option key={status}>{status}</option>)}
          </SelectField>
          <SelectField id="maintenance-priority" label="Priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}>
            <option value="">All priorities</option>
            {priorities.map((priority) => <option key={priority}>{priority}</option>)}
          </SelectField>
          <span className="filter-count">{visibleRequests.length} requests</span>
        </FilterBar>
        <ErrorBanner message={error} onRetry={loadRequests} />
        {loading ? <LoadingBlock label="Loading maintenance requests…" /> : (
          <DataTable
            columns={columns}
            rows={visibleRequests}
            emptyTitle={query || statusFilter || priorityFilter ? 'No matching requests' : 'No maintenance requests'}
            emptyText={query || statusFilter || priorityFilter ? 'Adjust your search or filters to see other requests.' : isTenant ? 'Submit a request whenever something needs attention.' : 'New tenant requests will show up here.'}
          />
        )}
      </section>

      {isTenant && (
        <Modal open={createModal.open} onClose={createModal.hide} title="Submit a maintenance request" description="Your owner will be able to review the request and update its status." wide>
          <form className="form-grid" onSubmit={createRequest}>
            <SelectField id="request-agreement" label="Rental agreement" required value={form.agreement_id}
              onChange={(event) => setForm({ ...form, agreement_id: event.target.value })}>
              <option value="">Choose your current home</option>
              {agreements.filter(isCurrentAgreement).map((agreement) => (
                <option key={agreement.id} value={agreement.id}>Property #{agreement.property_id} · AG-{String(agreement.id).padStart(4, '0')}</option>
              ))}
            </SelectField>
            <Field id="request-title" label="What needs attention?" maxLength={150} required value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })} />
            <SelectField id="request-priority" label="Priority" value={form.priority}
              onChange={(event) => setForm({ ...form, priority: event.target.value })}>
              {priorities.map((priority) => <option key={priority}>{priority}</option>)}
            </SelectField>
            <TextAreaField id="request-description" label="Describe the issue" rows="5" maxLength={5000} required value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })} />
            {!agreements.some(isCurrentAgreement) && (
              <div className="form-span form-alert">A current active rental agreement is required to submit a maintenance request.</div>
            )}
            <div className="modal-actions form-span">
              <Button variant="subtle" onClick={createModal.hide}>Cancel</Button>
              <Button type="submit" loading={saving} disabled={!agreements.some(isCurrentAgreement)}>Submit request</Button>
            </div>
          </form>
        </Modal>
      )}

      <Modal open={detailsModal.open} onClose={detailsModal.hide} title="Maintenance request details" wide>
        {detailsLoading ? <LoadingBlock label="Loading request…" /> : details && (
          <>
            <div className="detail-grid">
              <div><small>Request</small><strong>#{details.id} · {details.title}</strong></div>
              <div><small>Status</small><StatusBadge status={details.status} /></div>
              <div><small>Priority</small><StatusBadge status={details.priority} /></div>
              <div><small>Property</small><strong>Property #{details.property_id}</strong></div>
              <div><small>Tenant</small><strong>Tenant #{details.tenant_id}</strong></div>
              <div><small>Submitted</small><strong>{formatDate(details.created_at)}</strong></div>
            </div>
            <div className="request-description"><small>DESCRIPTION</small><p>{details.description}</p></div>
          </>
        )}
      </Modal>
    </>
  )
}
