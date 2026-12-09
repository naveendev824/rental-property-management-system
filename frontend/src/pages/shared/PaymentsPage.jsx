import { useCallback, useEffect, useMemo, useState } from 'react'
import { agreementApi } from '../../api/agreementApi'
import { getApiError } from '../../api/client'
import { paymentApi } from '../../api/paymentApi'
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
  formatMonth,
  useDisclosure,
} from '../../components/common'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'

const blankPayment = {
  agreement_id: '',
  payment_month: '',
  amount: '',
  status: 'Pending',
  payment_method: '',
  payment_date: '',
}
const paymentMethods = ['Cash', 'Bank Transfer', 'UPI', 'Other']
const todayISO = new Date().toISOString().slice(0, 10)

export function PaymentsPage() {
  const { user } = useAuth()
  const isTenant = user?.role === 'Tenant'
  const [payments, setPayments] = useState([])
  const [agreements, setAgreements] = useState([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [monthFilter, setMonthFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(blankPayment)
  const [saving, setSaving] = useState(false)
  const [details, setDetails] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [editing, setEditing] = useState(null)
  const [editForm, setEditForm] = useState({ status: 'Paid', payment_method: '', payment_date: '' })
  const [editSaving, setEditSaving] = useState(false)
  const createModal = useDisclosure()
  const detailModal = useDisclosure()
  const editModal = useDisclosure()
  const notify = useToast()

  const loadPayments = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (isTenant) {
        const { data } = await paymentApi.mine()
        setPayments(data)
      } else {
        const [paymentResponse, agreementResponse] = await Promise.all([
          paymentApi.list(),
          agreementApi.list(),
        ])
        setPayments(paymentResponse.data)
        setAgreements(agreementResponse.data)
      }
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [isTenant])

  useEffect(() => {
    loadPayments()
  }, [loadPayments])

  const visiblePayments = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return payments.filter((payment) => {
      const matchesQuery = !needle || [
        payment.agreement_id,
        payment.status,
        payment.payment_method,
        payment.payment_date,
      ].some((value) => String(value || '').toLowerCase().includes(needle))
      const matchesMonth = !monthFilter || payment.payment_month?.slice(0, 7) === monthFilter
      return matchesQuery && matchesMonth && (!statusFilter || payment.status === statusFilter)
    })
  }, [payments, query, monthFilter, statusFilter])

  async function createPayment(event) {
    event.preventDefault()
    setSaving(true)
    const payload = {
      agreement_id: Number(form.agreement_id),
      payment_month: `${form.payment_month}-01`,
      status: form.status,
      payment_method: form.status === 'Paid' ? form.payment_method : null,
      payment_date: form.status === 'Paid' ? form.payment_date : null,
    }
    if (form.amount) payload.amount = form.amount
    try {
      await paymentApi.create(payload)
      notify('Monthly payment record created.')
      setForm(blankPayment)
      createModal.hide()
      await loadPayments()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setSaving(false)
    }
  }

  function startEdit(payment) {
    setEditing(payment)
    setEditForm({
      status: 'Paid',
      payment_method: payment.payment_method || '',
      payment_date: payment.payment_date || new Date().toISOString().slice(0, 10),
    })
    editModal.show()
  }

  async function updatePayment(event) {
    event.preventDefault()
    if (!editing) return
    setEditSaving(true)
    try {
      await paymentApi.update(editing.id, {
        status: editForm.status,
        payment_method: editForm.payment_method,
        payment_date: editForm.payment_date,
      })
      notify('Payment record updated.')
      editModal.hide()
      setEditing(null)
      await loadPayments()
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
    } finally {
      setEditSaving(false)
    }
  }

  async function openDetails(payment) {
    detailModal.show()
    setDetailsLoading(true)
    setDetails(null)
    try {
      const { data } = await paymentApi.get(payment.id)
      setDetails(data)
    } catch (requestError) {
      notify(getApiError(requestError), 'error')
      detailModal.hide()
    } finally {
      setDetailsLoading(false)
    }
  }

  const columns = [
    { key: 'payment_month', label: 'RENT PERIOD', render: (payment) => <strong>{formatMonth(payment.payment_month)}</strong> },
    { key: 'agreement_id', label: 'AGREEMENT', render: (payment) => `AG-${String(payment.agreement_id).padStart(4, '0')}` },
    { key: 'amount', label: 'AMOUNT', render: (payment) => <strong>{formatCurrency(payment.amount)}</strong> },
    { key: 'status', label: 'STATUS', render: (payment) => <StatusBadge status={payment.status} /> },
    { key: 'payment_method', label: 'METHOD', render: (payment) => payment.payment_method || '—' },
    { key: 'payment_date', label: 'PAID ON', render: (payment) => payment.payment_date ? formatDate(payment.payment_date) : '—' },
    {
      key: 'actions',
      label: '',
      render: (payment) => (
        <div className="row-actions">
          <IconButton label="View payment details" icon="file" onClick={() => openDetails(payment)} />
          {!isTenant && payment.status !== 'Paid' && (
            <Button size="small" variant="subtle" onClick={() => startEdit(payment)}>Mark paid</Button>
          )}
        </div>
      ),
    },
  ]

  const pendingCount = payments.filter((payment) => payment.status === 'Pending').length
  const overdueCount = payments.filter((payment) => payment.status === 'Overdue').length

  return (
    <>
      <PageHeader
        eyebrow={isTenant ? 'YOUR RENTAL' : 'RENT & RECORDS'}
        title={isTenant ? 'Payment history' : 'Payments'}
        description={isTenant
          ? 'Review monthly rent records and payment status for your agreements.'
          : 'Record monthly rent manually and keep pending and overdue amounts visible.'}
        action={!isTenant && (
          <Button onClick={() => { setForm(blankPayment); createModal.show() }}>
            <Icon name="plus" size={17} /> Record payment
          </Button>
        )}
      />
      {!isTenant && (
        <div className="mini-stat-row">
          <div className="mini-stat"><span className="pulse-dot dot-amber" />Pending <strong>{pendingCount}</strong></div>
          <div className="mini-stat"><span className="pulse-dot dot-red" />Overdue <strong>{overdueCount}</strong></div>
          <p>Overdue status follows the agreement’s rent due day. Create a monthly record to track it.</p>
        </div>
      )}
      <section className="panel">
        <FilterBar>
          <SearchInput value={query} onChange={setQuery} placeholder="Search agreement, status, or method" />
          <label className="field filter-field" htmlFor="payment-month-filter">
            <span className="field-label">Month</span>
            <input id="payment-month-filter" className="input" type="month" value={monthFilter}
              onChange={(event) => setMonthFilter(event.target.value)} />
          </label>
          <SelectField id="payment-status-filter" label="Status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            <option>Pending</option>
            <option>Paid</option>
            <option>Overdue</option>
          </SelectField>
          <span className="filter-count">{visiblePayments.length} records</span>
        </FilterBar>
        <ErrorBanner message={error} onRetry={loadPayments} />
        {loading ? <LoadingBlock label="Loading payment history…" /> : (
          <DataTable
            columns={columns}
            rows={visiblePayments}
            emptyTitle={query || statusFilter || monthFilter ? 'No matching payment records' : 'No payment records yet'}
            emptyText={query || statusFilter || monthFilter ? 'Try adjusting your filters.' : 'Monthly rent records will appear here.'}
          />
        )}
      </section>

      {!isTenant && (
        <Modal open={createModal.open} onClose={createModal.hide} title="Record monthly rent" description="Create one record per agreement and rent month." wide>
          <form className="form-grid" onSubmit={createPayment}>
            <SelectField id="payment-agreement" label="Rental agreement" required value={form.agreement_id}
              onChange={(event) => {
                const agreementId = event.target.value
                const agreement = agreements.find((item) => String(item.id) === agreementId)
                setForm({ ...form, agreement_id: agreementId, amount: agreement ? String(agreement.monthly_rent) : '' })
              }}>
              <option value="">Choose an agreement</option>
              {agreements.map((agreement) => (
                <option key={agreement.id} value={agreement.id}>
                  AG-{String(agreement.id).padStart(4, '0')} · Property #{agreement.property_id} · Tenant #{agreement.tenant_id}
                </option>
              ))}
            </SelectField>
            <Field id="payment-month" label="Rent month" type="month" required value={form.payment_month}
              onChange={(event) => setForm({ ...form, payment_month: event.target.value })} />
            <Field id="payment-amount" label="Amount (₹)" type="number" min="0.01" step="0.01" value={form.amount}
              onChange={(event) => setForm({ ...form, amount: event.target.value })} />
            <SelectField id="payment-create-status" label="Initial status" value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value, payment_method: '', payment_date: '' })}>
              <option>Pending</option>
              <option>Paid</option>
            </SelectField>
            {form.status === 'Paid' && (
              <>
                <SelectField id="payment-method" label="Payment method" required value={form.payment_method}
                  onChange={(event) => setForm({ ...form, payment_method: event.target.value })}>
                  <option value="">Choose method</option>
                  {paymentMethods.map((method) => <option key={method}>{method}</option>)}
                </SelectField>
                <Field id="payment-date" label="Payment date" type="date" required max={todayISO}
                  value={form.payment_date} onChange={(event) => setForm({ ...form, payment_date: event.target.value })} />
              </>
            )}
            <div className="form-span form-caption">A record becomes overdue after the agreement’s rent due day. The same agreement/month can only be recorded once.</div>
            <div className="modal-actions form-span">
              <Button variant="subtle" onClick={createModal.hide}>Cancel</Button>
              <Button type="submit" loading={saving}>Save payment record</Button>
            </div>
          </form>
        </Modal>
      )}

      {!isTenant && (
        <Modal open={editModal.open} onClose={editModal.hide} title="Update payment record" description={editing ? `${formatMonth(editing.payment_month)} · AG-${String(editing.agreement_id).padStart(4, '0')}` : ''}>
          <form className="form-grid" onSubmit={updatePayment}>
            <SelectField id="payment-update-status" label="Status" value={editForm.status} onChange={(event) => setEditForm({ ...editForm, status: event.target.value })}>
              <option>Paid</option>
            </SelectField>
            <SelectField id="payment-update-method" label="Payment method" required value={editForm.payment_method}
              onChange={(event) => setEditForm({ ...editForm, payment_method: event.target.value })}>
              <option value="">Choose method</option>
              {paymentMethods.map((method) => <option key={method}>{method}</option>)}
            </SelectField>
            <Field id="payment-update-date" label="Payment date" type="date" max={todayISO} required
              value={editForm.payment_date} onChange={(event) => setEditForm({ ...editForm, payment_date: event.target.value })} />
            <div className="modal-actions form-span">
              <Button variant="subtle" onClick={editModal.hide}>Cancel</Button>
              <Button type="submit" loading={editSaving}>Save paid status</Button>
            </div>
          </form>
        </Modal>
      )}

      <Modal open={detailModal.open} onClose={detailModal.hide} title="Payment details">
        {detailsLoading ? <LoadingBlock label="Loading payment…" /> : details && (
          <div className="detail-grid">
            <div><small>Rent period</small><strong>{formatMonth(details.payment_month)}</strong></div>
            <div><small>Status</small><StatusBadge status={details.status} /></div>
            <div><small>Agreement</small><strong>AG-{String(details.agreement_id).padStart(4, '0')}</strong></div>
            <div><small>Amount</small><strong>{formatCurrency(details.amount)}</strong></div>
            <div><small>Payment method</small><strong>{details.payment_method || 'Not recorded'}</strong></div>
            <div><small>Payment date</small><strong>{formatDate(details.payment_date)}</strong></div>
          </div>
        )}
      </Modal>
    </>
  )
}
