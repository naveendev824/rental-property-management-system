import { useCallback, useEffect, useMemo, useState } from 'react'
import { getApiError } from '../../api/client'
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
  TextAreaField,
  useDisclosure,
} from '../../components/common'
import { useToast } from '../../context/ToastContext'

const blankTenant = { user_id: '', phone: '', address: '', emergency_contact: '' }

export function TenantsPage() {
  const [tenants, setTenants] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(blankTenant)
  const [saving, setSaving] = useState(false)
  const modal = useDisclosure()
  const notify = useToast()

  const loadTenants = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await tenantApi.list()
      setTenants(data)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadTenants()
  }, [loadTenants])

  const visibleTenants = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return tenants
    return tenants.filter((tenant) =>
      [tenant.id, tenant.user_id, tenant.phone, tenant.address, tenant.emergency_contact]
        .some((value) => String(value || '').toLowerCase().includes(needle))
    )
  }, [tenants, query])

  function startCreate() {
    setEditing(null)
    setForm(blankTenant)
    modal.show()
  }

  function startEdit(tenant) {
    setEditing(tenant)
    setForm({
      user_id: String(tenant.user_id),
      phone: tenant.phone || '',
      address: tenant.address || '',
      emergency_contact: tenant.emergency_contact || '',
    })
    modal.show()
  }

  async function saveTenant(event) {
    event.preventDefault()
    setSaving(true)
    const details = {
      phone: form.phone.trim(),
      address: form.address.trim(),
      emergency_contact: form.emergency_contact.trim() || null,
    }
    try {
      if (editing) await tenantApi.update(editing.id, details)
      else await tenantApi.create({ ...details, user_id: Number(form.user_id) })
      notify(editing ? 'Tenant details updated.' : 'Tenant profile added.')
      modal.hide()
      await loadTenants()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    {
      key: 'id',
      label: 'TENANT',
      render: (tenant) => (
        <div className="table-person">
          <span className="table-avatar"><Icon name="users" size={16} /></span>
          <span><strong>Tenant #{tenant.id}</strong><small>Account #{tenant.user_id}</small></span>
        </div>
      ),
    },
    { key: 'phone', label: 'PHONE' },
    { key: 'address', label: 'ADDRESS' },
    { key: 'emergency_contact', label: 'EMERGENCY CONTACT' },
    {
      key: 'actions',
      label: '',
      render: (tenant) => <IconButton label="Edit tenant" icon="edit" onClick={() => startEdit(tenant)} />,
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="PEOPLE & RELATIONSHIPS"
        title="Tenants"
        description="Manage tenant profiles linked to your owner account."
        action={<Button onClick={startCreate}><Icon name="plus" size={17} /> Add tenant</Button>}
      />
      <div className="info-strip">
        <Icon name="shield" size={17} />
        <span>Tenants first register their own account. Add the account ID they share with you to create their rental profile.</span>
      </div>
      <section className="panel">
        <FilterBar>
          <SearchInput value={query} onChange={setQuery} placeholder="Search by account, phone, or address" />
          <span className="filter-count">{visibleTenants.length} tenant profiles</span>
        </FilterBar>
        <ErrorBanner message={error} onRetry={loadTenants} />
        {loading ? <LoadingBlock label="Loading tenant profiles…" /> : (
          <DataTable
            columns={columns}
            rows={visibleTenants}
            emptyTitle={query ? 'No matching tenant profiles' : 'No tenants added yet'}
            emptyText={query ? 'Try a different search term.' : 'Add a registered tenant account to create a rental agreement.'}
          />
        )}
      </section>

      <Modal
        open={modal.open}
        onClose={modal.hide}
        title={editing ? 'Edit tenant profile' : 'Add a tenant'}
        description={editing ? 'Update the contact details for this profile.' : 'Link a registered Tenant account to your portfolio.'}
      >
        <form className="form-grid" onSubmit={saveTenant}>
          {!editing && (
            <Field id="tenant-user-id" label="Tenant account ID" type="number" min="1" step="1" required
              hint="Ask the tenant for the ID shown in their account."
              value={form.user_id}
              onChange={(event) => setForm({ ...form, user_id: event.target.value })} />
          )}
          {editing && <div className="profile-id-note">Tenant #{editing.id} · Account #{editing.user_id}</div>}
          <Field id="tenant-phone" label="Phone number" type="tel" required value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          <TextAreaField id="tenant-address" label="Address" rows="3" required value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })} />
          <Field id="tenant-emergency" label="Emergency contact" value={form.emergency_contact}
            onChange={(event) => setForm({ ...form, emergency_contact: event.target.value })} />
          <div className="modal-actions form-span">
            <Button variant="subtle" onClick={modal.hide}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Save changes' : 'Add tenant'}</Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
