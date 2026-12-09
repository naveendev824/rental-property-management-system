import { useCallback, useEffect, useMemo, useState } from 'react'
import { agreementApi } from '../../api/agreementApi'
import { getApiError } from '../../api/client'
import { propertyApi } from '../../api/propertyApi'
import { tenantApi } from '../../api/tenantApi'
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
  formatCurrency,
  formatDate,
  useDisclosure,
} from '../../components/common'
import { useToast } from '../../context/ToastContext'

const blankAgreement = {
  property_id: '',
  tenant_id: '',
  start_date: '',
  end_date: '',
  monthly_rent: '',
  security_deposit: '',
  rent_due_day: '1',
}

export function AgreementsPage() {
  const [agreements, setAgreements] = useState([])
  const [properties, setProperties] = useState([])
  const [tenants, setTenants] = useState([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(blankAgreement)
  const [saving, setSaving] = useState(false)
  const [details, setDetails] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [terminateTarget, setTerminateTarget] = useState(null)
  const [terminating, setTerminating] = useState(false)
  const modal = useDisclosure()
  const detailsModal = useDisclosure()
  const notify = useToast()

  const loadAgreements = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await agreementApi.list()
      setAgreements(data)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAgreements()
  }, [loadAgreements])

  const visibleAgreements = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return agreements.filter((agreement) => {
      const matchesQuery = !needle || [
        agreement.id,
        agreement.property_id,
        agreement.tenant_id,
        agreement.status,
      ].some((value) => String(value || '').toLowerCase().includes(needle))
      return matchesQuery && (!statusFilter || agreement.status === statusFilter)
    })
  }, [agreements, query, statusFilter])

  async function startCreate() {
    setEditing(null)
    setForm(blankAgreement)
    try {
      const [propertyResponse, tenantResponse] = await Promise.all([
        propertyApi.list(),
        tenantApi.list(),
      ])
      setProperties(propertyResponse.data)
      setTenants(tenantResponse.data)
      if (!propertyResponse.data.length || !tenantResponse.data.length) {
        notify('Add a property and a tenant profile before creating an agreement.', 'error')
        return
      }
      modal.show()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    }
  }

  function startEdit(agreement) {
    setEditing(agreement)
    setForm({
      property_id: String(agreement.property_id),
      tenant_id: String(agreement.tenant_id),
      start_date: agreement.start_date,
      end_date: agreement.end_date,
      monthly_rent: String(agreement.monthly_rent),
      security_deposit: String(agreement.security_deposit),
      rent_due_day: String(agreement.rent_due_day),
    })
    modal.show()
  }

  async function saveAgreement(event) {
    event.preventDefault()
    setSaving(true)
    const payload = {
      start_date: form.start_date,
      end_date: form.end_date,
      monthly_rent: form.monthly_rent,
      security_deposit: form.security_deposit,
      rent_due_day: Number(form.rent_due_day),
    }
    try {
      if (editing) {
        await agreementApi.update(editing.id, payload)
        notify('Agreement details updated.')
      } else {
        await agreementApi.create({
          ...payload,
          property_id: Number(form.property_id),
          tenant_id: Number(form.tenant_id),
        })
        notify('Rental agreement created.')
      }
      modal.hide()
      await loadAgreements()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function openDetails(agreement) {
    detailsModal.show()
    setDetailsLoading(true)
    setDetails(null)
    try {
      const { data } = await agreementApi.get(agreement.id)
      setDetails(data)
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
      detailsModal.hide()
    } finally {
      setDetailsLoading(false)
    }
  }

  async function terminateAgreement() {
    if (!terminateTarget) return
    setTerminating(true)
    try {
      await agreementApi.terminate(terminateTarget.id)
      notify('Agreement terminated.')
      setTerminateTarget(null)
      await loadAgreements()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setTerminating(false)
    }
  }

  const columns = [
    { key: 'id', label: 'AGREEMENT', render: (agreement) => <strong className="id-cell">AG-{String(agreement.id).padStart(4, '0')}</strong> },
    { key: 'property_id', label: 'PROPERTY', render: (agreement) => `Property #${agreement.property_id}` },
    { key: 'tenant_id', label: 'TENANT', render: (agreement) => `Tenant #${agreement.tenant_id}` },
    { key: 'term', label: 'TERM', render: (agreement) => <span>{formatDate(agreement.start_date)}<small className="table-subtext">to {formatDate(agreement.end_date)}</small></span> },
    { key: 'monthly_rent', label: 'MONTHLY RENT', render: (agreement) => formatCurrency(agreement.monthly_rent) },
    { key: 'status', label: 'STATUS', render: (agreement) => <StatusBadge status={agreement.status} /> },
    {
      key: 'actions',
      label: '',
      render: (agreement) => (
        <div className="row-actions">
          <IconButton label="View agreement details" icon="file" onClick={() => openDetails(agreement)} />
          {agreement.status === 'Active' && (
            <>
              <IconButton label="Edit agreement" icon="edit" onClick={() => startEdit(agreement)} />
              <Button variant="subtle" size="small" onClick={() => setTerminateTarget(agreement)}>Terminate</Button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="LEASES & TERMS"
        title="Rental agreements"
        description="Create and maintain clear rental terms for each property and tenant."
        action={<Button onClick={startCreate}><Icon name="plus" size={17} /> New agreement</Button>}
      />
      <section className="panel">
        <FilterBar>
          <SearchInput value={query} onChange={setQuery} placeholder="Search agreement, property, or tenant ID" />
          <SelectField id="agreement-status" label="Status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            <option>Active</option>
            <option>Expired</option>
            <option>Terminated</option>
          </SelectField>
          <span className="filter-count">{visibleAgreements.length} agreements</span>
        </FilterBar>
        <ErrorBanner message={error} onRetry={loadAgreements} />
        {loading ? <LoadingBlock label="Loading agreements…" /> : (
          <DataTable
            columns={columns}
            rows={visibleAgreements}
            emptyTitle={query || statusFilter ? 'No matching agreements' : 'No agreements yet'}
            emptyText={query || statusFilter ? 'Try another search or status filter.' : 'Create an agreement to formalize a rental.'}
          />
        )}
      </section>

      <Modal
        open={modal.open}
        onClose={modal.hide}
        title={editing ? 'Edit agreement' : 'Create rental agreement'}
        description={editing ? 'Update terms for this active agreement.' : 'Choose the property, tenant, and rental terms.'}
        wide
      >
        <form className="form-grid" onSubmit={saveAgreement}>
          {!editing && (
            <>
              <SelectField id="agreement-property" label="Property" required value={form.property_id}
                onChange={(event) => {
                  const propertyId = event.target.value
                  const property = properties.find((item) => String(item.id) === propertyId)
                  setForm({
                    ...form,
                    property_id: propertyId,
                    monthly_rent: property ? String(property.monthly_rent) : form.monthly_rent,
                    security_deposit: property ? String(property.security_deposit) : form.security_deposit,
                  })
                }}>
                <option value="">Choose a property</option>
                {properties.map((property) => <option key={property.id} value={property.id}>{property.property_name} · #{property.id} · {property.status}</option>)}
              </SelectField>
              <SelectField id="agreement-tenant" label="Tenant" required value={form.tenant_id}
                onChange={(event) => setForm({ ...form, tenant_id: event.target.value })}>
                <option value="">Choose a tenant</option>
                {tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>Tenant #{tenant.id} · Account #{tenant.user_id}</option>)}
              </SelectField>
            </>
          )}
          {editing && <div className="profile-id-note form-span">Property #{editing.property_id} · Tenant #{editing.tenant_id}</div>}
          <Field id="agreement-start" label="Start date" type="date" required value={form.start_date}
            onChange={(event) => setForm({ ...form, start_date: event.target.value })} />
          <Field id="agreement-end" label="End date" type="date" required value={form.end_date}
            onChange={(event) => setForm({ ...form, end_date: event.target.value })} />
          <Field id="agreement-rent" label="Monthly rent (₹)" type="number" min="0.01" step="0.01" required value={form.monthly_rent}
            onChange={(event) => setForm({ ...form, monthly_rent: event.target.value })} />
          <Field id="agreement-deposit" label="Security deposit (₹)" type="number" min="0" step="0.01" required value={form.security_deposit}
            onChange={(event) => setForm({ ...form, security_deposit: event.target.value })} />
          <Field id="agreement-due-day" label="Rent due day" type="number" min="1" max="31" step="1" required value={form.rent_due_day}
            onChange={(event) => setForm({ ...form, rent_due_day: event.target.value })} />
          <div className="modal-actions form-span">
            <Button variant="subtle" onClick={modal.hide}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Save changes' : 'Create agreement'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={detailsModal.open} onClose={detailsModal.hide} title="Agreement details">
        {detailsLoading ? <LoadingBlock label="Loading agreement…" /> : details && (
          <div className="detail-grid">
            <div><small>Agreement</small><strong>AG-{String(details.id).padStart(4, '0')}</strong></div>
            <div><small>Status</small><StatusBadge status={details.status} /></div>
            <div><small>Property</small><strong>Property #{details.property_id}</strong></div>
            <div><small>Tenant</small><strong>Tenant #{details.tenant_id}</strong></div>
            <div><small>Start date</small><strong>{formatDate(details.start_date)}</strong></div>
            <div><small>End date</small><strong>{formatDate(details.end_date)}</strong></div>
            <div><small>Monthly rent</small><strong>{formatCurrency(details.monthly_rent)}</strong></div>
            <div><small>Security deposit</small><strong>{formatCurrency(details.security_deposit)}</strong></div>
            <div><small>Rent due day</small><strong>{details.rent_due_day}</strong></div>
          </div>
        )}
      </Modal>

      {terminateTarget && (
        <Modal open onClose={() => setTerminateTarget(null)} title="Terminate this agreement?">
          <p className="confirm-copy">
            Agreement AG-{String(terminateTarget.id).padStart(4, '0')} will be marked Terminated and retained in your history.
          </p>
          <div className="modal-actions">
            <Button variant="subtle" onClick={() => setTerminateTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={terminating} onClick={terminateAgreement}>Terminate agreement</Button>
          </div>
        </Modal>
      )}
    </>
  )
}
