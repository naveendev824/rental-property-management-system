import { useCallback, useEffect, useMemo, useState } from 'react'
import { propertyApi } from '../../api/propertyApi'
import { getApiError } from '../../api/client'
import {
  Button,
  ConfirmDialog,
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
  formatCurrency,
  useDisclosure,
} from '../../components/common'
import { useToast } from '../../context/ToastContext'

const blankProperty = {
  property_name: '',
  property_type: 'Apartment',
  address: '',
  city: '',
  state: '',
  pin_code: '',
  bedrooms: '',
  bathrooms: '',
  monthly_rent: '',
  security_deposit: '',
  description: '',
}

export function PropertiesPage() {
  const [properties, setProperties] = useState([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(blankProperty)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const modal = useDisclosure()
  const notify = useToast()

  const loadProperties = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await propertyApi.list()
      setProperties(data)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProperties()
  }, [loadProperties])

  const visibleProperties = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return properties.filter((property) => {
      const matchesQuery = !needle || [
        property.property_name,
        property.property_type,
        property.address,
        property.city,
        property.state,
      ].some((value) => String(value || '').toLowerCase().includes(needle))
      return matchesQuery && (!statusFilter || property.status === statusFilter)
    })
  }, [properties, query, statusFilter])

  function startCreate() {
    setEditing(null)
    setForm(blankProperty)
    modal.show()
  }

  function startEdit(property) {
    setEditing(property)
    setForm({
      property_name: property.property_name || '',
      property_type: property.property_type || 'Apartment',
      address: property.address || '',
      city: property.city || '',
      state: property.state || '',
      pin_code: property.pin_code || '',
      bedrooms: String(property.bedrooms ?? ''),
      bathrooms: String(property.bathrooms ?? ''),
      monthly_rent: String(property.monthly_rent ?? ''),
      security_deposit: String(property.security_deposit ?? ''),
      description: property.description || '',
    })
    modal.show()
  }

  async function saveProperty(event) {
    event.preventDefault()
    setSaving(true)
    const payload = {
      ...form,
      bedrooms: Number(form.bedrooms),
      bathrooms: Number(form.bathrooms),
      monthly_rent: form.monthly_rent,
      security_deposit: form.security_deposit,
      description: form.description || null,
    }
    try {
      if (editing) await propertyApi.update(editing.id, payload)
      else await propertyApi.create(payload)
      notify(editing ? 'Property updated.' : 'Property added to your portfolio.')
      modal.hide()
      await loadProperties()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function deleteProperty() {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await propertyApi.remove(deleting.id)
      notify('Property deleted.')
      setDeleting(null)
      await loadProperties()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setDeleteBusy(false)
    }
  }

  const columns = [
    {
      key: 'property_name',
      label: 'PROPERTY',
      render: (property) => (
        <div className="table-person">
          <span className="table-avatar table-avatar-building"><Icon name="building" size={16} /></span>
          <span><strong>{property.property_name}</strong><small>{property.property_type}</small></span>
        </div>
      ),
    },
    { key: 'address', label: 'LOCATION', render: (property) => <span>{property.city}, {property.state}<small className="table-subtext">{property.address}</small></span> },
    { key: 'bedrooms', label: 'BEDS / BATHS', render: (property) => `${property.bedrooms} bd · ${property.bathrooms} ba` },
    { key: 'monthly_rent', label: 'MONTHLY RENT', render: (property) => <strong>{formatCurrency(property.monthly_rent)}</strong> },
    { key: 'status', label: 'STATUS', render: (property) => <StatusBadge status={property.status} /> },
    {
      key: 'actions',
      label: '',
      render: (property) => (
        <div className="row-actions">
          <IconButton label="Edit property" icon="edit" onClick={() => startEdit(property)} />
          <IconButton label="Delete property" icon="trash" variant="icon-danger" onClick={() => setDeleting(property)} />
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="YOUR PORTFOLIO"
        title="Properties"
        description="Keep property details, availability, and rent all in one place."
        action={<Button onClick={startCreate}><Icon name="plus" size={17} /> Add property</Button>}
      />
      <section className="panel">
        <FilterBar>
          <SearchInput value={query} onChange={setQuery} placeholder="Search properties or locations" />
          <SelectField id="property-status" label="Status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            <option>Available</option>
            <option>Occupied</option>
            <option>Under Maintenance</option>
          </SelectField>
          <span className="filter-count">{visibleProperties.length} properties</span>
        </FilterBar>
        <ErrorBanner message={error} onRetry={loadProperties} />
        {loading ? <LoadingBlock label="Loading your properties…" /> : (
          <DataTable
            columns={columns}
            rows={visibleProperties}
            emptyTitle={query || statusFilter ? 'No matching properties' : 'Your portfolio is ready'}
            emptyText={query || statusFilter ? 'Adjust your search or filters to see more results.' : 'Add your first property to start building your portfolio.'}
            rowKey="id"
          />
        )}
      </section>

      <Modal
        open={modal.open}
        onClose={modal.hide}
        title={editing ? 'Edit property details' : 'Add a property'}
        description="A few details help keep your rental portfolio organized."
        wide
      >
        <form className="form-grid" onSubmit={saveProperty}>
          <Field id="property-name" label="Property name" required value={form.property_name}
            onChange={(event) => setForm({ ...form, property_name: event.target.value })} />
          <SelectField id="property-type" label="Property type" required value={form.property_type}
            onChange={(event) => setForm({ ...form, property_type: event.target.value })}>
            {['Apartment', 'House', 'Condo', 'Villa', 'Studio', 'Other'].map((type) => <option key={type}>{type}</option>)}
          </SelectField>
          <Field id="property-address" label="Street address" required value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })} />
          <Field id="property-city" label="City" required value={form.city}
            onChange={(event) => setForm({ ...form, city: event.target.value })} />
          <Field id="property-state" label="State" required value={form.state}
            onChange={(event) => setForm({ ...form, state: event.target.value })} />
          <Field id="property-pin" label="Postal / PIN code" required value={form.pin_code}
            onChange={(event) => setForm({ ...form, pin_code: event.target.value })} />
          <Field id="property-bedrooms" label="Bedrooms" type="number" min="0" step="1" required value={form.bedrooms}
            onChange={(event) => setForm({ ...form, bedrooms: event.target.value })} />
          <Field id="property-bathrooms" label="Bathrooms" type="number" min="0" step="1" required value={form.bathrooms}
            onChange={(event) => setForm({ ...form, bathrooms: event.target.value })} />
          <Field id="property-rent" label="Monthly rent (₹)" type="number" min="0.01" step="0.01" required value={form.monthly_rent}
            onChange={(event) => setForm({ ...form, monthly_rent: event.target.value })} />
          <Field id="property-deposit" label="Security deposit (₹)" type="number" min="0" step="0.01" required value={form.security_deposit}
            onChange={(event) => setForm({ ...form, security_deposit: event.target.value })} />
          <TextAreaField id="property-description" label="Description" rows="3" value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })} />
          <div className="modal-actions form-span">
            <Button variant="subtle" onClick={modal.hide}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Save changes' : 'Add property'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={deleteProperty}
        title="Delete this property?"
        confirmLabel="Delete property"
        danger
        loading={deleteBusy}
      >
        {deleting?.property_name} will be removed. The backend may reject deletion while records still reference this property.
      </ConfirmDialog>
    </>
  )
}
