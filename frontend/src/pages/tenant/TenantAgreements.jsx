import { useCallback, useEffect, useMemo, useState } from 'react'
import { agreementApi } from '../../api/agreementApi'
import { getApiError } from '../../api/client'
import {
  DataTable,
  ErrorBanner,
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

export function TenantAgreements() {
  const [agreements, setAgreements] = useState([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [details, setDetails] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const modal = useDisclosure()
  const notify = useToast()

  const loadAgreements = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await agreementApi.mine()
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
      const matchesText = !needle || [
        agreement.id,
        agreement.property_id,
        agreement.status,
      ].some((value) => String(value || '').toLowerCase().includes(needle))
      return matchesText && (!statusFilter || agreement.status === statusFilter)
    })
  }, [agreements, query, statusFilter])

  async function openDetails(agreement) {
    modal.show()
    setDetailsLoading(true)
    setDetails(null)
    try {
      const { data } = await agreementApi.get(agreement.id)
      setDetails(data)
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
      modal.hide()
    } finally {
      setDetailsLoading(false)
    }
  }

  const columns = [
    { key: 'id', label: 'AGREEMENT', render: (agreement) => `AG-${String(agreement.id).padStart(4, '0')}` },
    { key: 'property_id', label: 'PROPERTY', render: (agreement) => `Property #${agreement.property_id}` },
    { key: 'start_date', label: 'STARTS', render: (agreement) => formatDate(agreement.start_date) },
    { key: 'end_date', label: 'ENDS', render: (agreement) => formatDate(agreement.end_date) },
    { key: 'monthly_rent', label: 'MONTHLY RENT', render: (agreement) => formatCurrency(agreement.monthly_rent) },
    { key: 'status', label: 'STATUS', render: (agreement) => <StatusBadge status={agreement.status} /> },
    { key: 'actions', label: '', render: (agreement) => <button type="button" className="table-link" onClick={() => openDetails(agreement)}>View details →</button> },
  ]

  return (
    <>
      <PageHeader
        eyebrow="YOUR RENTAL"
        title="My agreements"
        description="Review the terms and dates of your rental agreements."
      />
      <section className="panel">
        <div className="panel-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search agreement or property" />
          <SelectField id="tenant-agreement-status" label="Status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            <option>Active</option>
            <option>Expired</option>
            <option>Terminated</option>
          </SelectField>
        </div>
        <ErrorBanner message={error} onRetry={loadAgreements} />
        {loading ? <LoadingBlock label="Loading your agreements…" /> : (
          <DataTable
            columns={columns}
            rows={visibleAgreements}
            emptyTitle={query || statusFilter ? 'No matching agreements' : 'No agreements yet'}
            emptyText={query || statusFilter ? 'Try another search or status.' : 'Your owner can share an agreement when your rental is ready.'}
          />
        )}
      </section>
      <Modal open={modal.open} onClose={modal.hide} title="Agreement details">
        {detailsLoading ? <LoadingBlock label="Loading agreement…" /> : details && (
          <div className="detail-grid">
            <div><small>Agreement</small><strong>AG-{String(details.id).padStart(4, '0')}</strong></div>
            <div><small>Status</small><StatusBadge status={details.status} /></div>
            <div><small>Property</small><strong>Property #{details.property_id}</strong></div>
            <div><small>Start date</small><strong>{formatDate(details.start_date)}</strong></div>
            <div><small>End date</small><strong>{formatDate(details.end_date)}</strong></div>
            <div><small>Monthly rent</small><strong>{formatCurrency(details.monthly_rent)}</strong></div>
            <div><small>Security deposit</small><strong>{formatCurrency(details.security_deposit)}</strong></div>
            <div><small>Rent due day</small><strong>{details.rent_due_day}</strong></div>
          </div>
        )}
      </Modal>
    </>
  )
}
