import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminApi } from '../../api/adminApi'
import { getApiError } from '../../api/client'
import {
  Button,
  ConfirmDialog,
  DataTable,
  ErrorBanner,
  Field,
  Icon,
  LoadingBlock,
  Modal,
  PageHeader,
  SearchInput,
  StatusBadge,
  useDisclosure,
} from '../../components/common'
import { useToast } from '../../context/ToastContext'

const tabs = [
  { key: 'all', label: 'All users' },
  { key: 'owners', label: 'Owners' },
  { key: 'tenants', label: 'Tenants' },
]

const blankOwner = { name: '', email: '', phone: '', password: '' }

export function AdminUsers() {
  const [tab, setTab] = useState('all')
  const [users, setUsers] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [owner, setOwner] = useState(blankOwner)
  const [saving, setSaving] = useState(false)
  const [targetUser, setTargetUser] = useState(null)
  const [statusSaving, setStatusSaving] = useState(false)
  const createDialog = useDisclosure()
  const notify = useToast()

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const request = tab === 'owners'
        ? adminApi.owners()
        : tab === 'tenants'
          ? adminApi.tenants()
          : adminApi.users()
      const { data } = await request
      setUsers(data)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [tab])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const filteredUsers = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return users
    return users.filter((user) =>
      [user.name, user.email, user.phone, user.role, String(user.id)]
        .some((value) => String(value || '').toLowerCase().includes(needle))
    )
  }, [users, query])

  async function createOwner(event) {
    event.preventDefault()
    setSaving(true)
    try {
      await adminApi.createOwner(owner)
      notify('Owner account created successfully.')
      setOwner(blankOwner)
      createDialog.hide()
      await loadUsers()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus() {
    if (!targetUser) return
    setStatusSaving(true)
    try {
      await adminApi.updateUserStatus(targetUser.id, !targetUser.is_active)
      notify(`Account ${targetUser.is_active ? 'deactivated' : 'activated'} successfully.`)
      setTargetUser(null)
      await loadUsers()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setStatusSaving(false)
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'USER',
      render: (user) => (
        <div className="table-person">
          <span className="table-avatar">{user.name?.trim()?.[0]?.toUpperCase() || 'U'}</span>
          <span><strong>{user.name}</strong><small>Account #{user.id}</small></span>
        </div>
      ),
    },
    { key: 'email', label: 'EMAIL' },
    { key: 'phone', label: 'PHONE' },
    { key: 'role', label: 'ROLE', render: (user) => <span className="role-tag">{user.role}</span> },
    { key: 'is_active', label: 'STATUS', render: (user) => <StatusBadge status={user.is_active ? 'Active' : 'Inactive'} /> },
    {
      key: 'actions',
      label: '',
      render: (user) => (
        <Button variant={user.is_active ? 'subtle' : 'outline'} size="small" onClick={() => setTargetUser(user)}>
          {user.is_active ? 'Deactivate' : 'Activate'}
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="User management"
        description="Review accounts, manage access, and welcome new property owners."
        action={<Button onClick={createDialog.show}><Icon name="plus" size={17} /> Create owner</Button>}
      />
      <section className="panel">
        <div className="panel-toolbar user-toolbar">
          <div className="tabs" role="tablist" aria-label="User category">
            {tabs.map((item) => (
              <button
                type="button"
                key={item.key}
                role="tab"
                aria-selected={tab === item.key}
                className={`tab-button ${tab === item.key ? 'tab-active' : ''}`}
                onClick={() => setTab(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Search users" />
        </div>
        <ErrorBanner message={error} onRetry={loadUsers} />
        {loading ? <LoadingBlock label="Loading accounts…" /> : (
          <DataTable
            columns={columns}
            rows={filteredUsers}
            emptyTitle="No accounts found"
            emptyText={query ? 'Try another name, email, or role.' : 'Accounts will appear here as people join.'}
          />
        )}
      </section>

      <Modal
        open={createDialog.open}
        onClose={createDialog.hide}
        title="Create an owner account"
        description="The owner can sign in with these credentials and add their property portfolio."
      >
        <form className="form-grid" onSubmit={createOwner}>
          <Field id="owner-name" label="Full name" autoComplete="name" required value={owner.name}
            onChange={(event) => setOwner({ ...owner, name: event.target.value })} />
          <Field id="owner-email" label="Email address" type="email" autoComplete="email" required value={owner.email}
            onChange={(event) => setOwner({ ...owner, email: event.target.value })} />
          <Field id="owner-phone" label="Phone number" type="tel" required value={owner.phone}
            onChange={(event) => setOwner({ ...owner, phone: event.target.value })} />
          <Field id="owner-password" label="Temporary password" type="password" minLength={8} required value={owner.password}
            onChange={(event) => setOwner({ ...owner, password: event.target.value })} />
          <div className="modal-actions form-span">
            <Button variant="subtle" onClick={createDialog.hide}>Cancel</Button>
            <Button type="submit" loading={saving}>Create account</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(targetUser)}
        onClose={() => setTargetUser(null)}
        onConfirm={changeStatus}
        title={`${targetUser?.is_active ? 'Deactivate' : 'Activate'} account?`}
        confirmLabel={targetUser?.is_active ? 'Deactivate account' : 'Activate account'}
        danger={targetUser?.is_active}
        loading={statusSaving}
      >
        {targetUser?.is_active
          ? `${targetUser?.name} will no longer be able to sign in until this account is reactivated.`
          : `${targetUser?.name} will be able to sign in again.`}
      </ConfirmDialog>
    </>
  )
}
