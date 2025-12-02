import { useEffect, useState } from 'react'

function StatCard({ label, value, icon, accent }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-4 shadow-md shadow-rose-100/70 border border-rose-100/80">
      <div className="absolute inset-x-10 -top-16 h-32 rounded-full bg-gradient-to-b from-rose-300/40 to-transparent blur-3xl" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-rose-400">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
        </div>
        <div
          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-100 bg-gradient-to-br ${accent}`}
        >
          <span className="text-lg">{icon}</span>
        </div>
      </div>
    </div>
  )
}

function SimpleTable({ title, columns, data }) {
  return (
    <div className="flex flex-col rounded-2xl bg-white shadow-md shadow-rose-100/80 border border-rose-100/80">
      <div className="flex items-center justify-between px-4 py-3 border-b border-rose-100/90 bg-rose-50/60">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        <button className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 hover:border-emerald-300 hover:bg-emerald-100">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Live
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-rose-100 text-sm">
          <thead className="bg-rose-50/80">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-[0.14em] text-rose-400"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-rose-50 bg-white">
            {data.map((row, idx) => (
              <tr key={idx} className="hover:bg-rose-50/80">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className="whitespace-nowrap px-4 py-2 text-xs text-slate-800"
                  >
                    {row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function UploadCsvPanel({ onUploaded }) {
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  const handleUpload = async () => {
    if (!file || uploading) return
    setUploading(true)
    setError('')
    setResult(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const res = await fetch('http://localhost:4000/api/upload-csv', {
        method: 'POST',
        body: formData,
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data?.error || 'Upload failed')
      }

      setResult(data)
      if (onUploaded) onUploaded(data)
    } catch (err) {
      setError(err.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="mt-4 flex items-center justify-center">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-md">
        <h2 className="text-lg font-semibold text-slate-900">Upload Sales CSV</h2>
        <p className="mt-1 text-sm text-slate-500">
          Choose a CSV file with columns: Invoice No, Invoice Date, Total Amount, Category.
        </p>

        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
          <input
            type="file"
            accept=".csv"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null)
              setResult(null)
              setError('')
            }}
            className="mx-auto block cursor-pointer text-sm text-slate-600"
          />
          <p className="text-xs text-slate-500">
            Maximum few MB. The file will be uploaded to your Neon database via the API
            server.
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleUpload}
            disabled={!file || uploading}
            className="inline-flex items-center gap-2 rounded-full bg-[#5044E5] px-4 py-2 text-xs font-semibold text-white shadow-md disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {uploading ? 'Uploading…' : 'Upload CSV'}
          </button>

          {onUploaded && (
            <button
              type="button"
              onClick={() => onUploaded(result)}
              className="text-xs font-medium text-[#5044E5] hover:underline"
            >
              Back to dashboard
            </button>
          )}
        </div>

        {error && (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-600">
            {error}
          </p>
        )}

        {result && (
          <div className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            <p>
              Imported <span className="font-semibold">{result.inserted}</span> rows
              across <span className="font-semibold">{result.categories}</span>{' '}
              categories.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

function App() {
  const [view, setView] = useState('dashboard')
  const [summary, setSummary] = useState(null)
  const [categoryRows, setCategoryRows] = useState([])
  const [recentInvoices, setRecentInvoices] = useState([])
  const [performanceRows, setPerformanceRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')

  const kpis = summary
    ? [
        {
          label: 'Total Revenue',
          value: `₹${Number(summary.total_revenue || 0).toLocaleString('en-IN')}`,
          icon: '₹',
          accent: 'from-[#5044E5] to-[#6b63ff] text-white',
        },
        {
          label: 'Total Invoices',
          value: Number(summary.total_invoices || 0).toLocaleString('en-IN'),
          icon: '⧉',
          accent: 'from-[#5044E5] to-[#6b63ff] text-white',
        },
        {
          label: 'Active Categories',
          value: String(summary.active_categories || 0),
          icon: '📂',
          accent: 'from-[#5044E5] to-[#6b63ff] text-white',
        },
      ]
    : []

  const categoryTable = {
    title: 'Invoice Count by Category',
    columns: [
      { key: 'category', label: 'Category' },
      { key: 'count', label: 'Count' },
      { key: 'amount', label: 'Amount' },
    ],
    data: categoryRows.map((row) => ({
      category: row.category,
      count: Number(row.count || 0).toLocaleString('en-IN'),
      amount: `₹${Number(row.amount || 0).toLocaleString('en-IN')}`,
    })),
  }

  const categoryFilterOptions = [
    'All',
    ...Array.from(new Set(categoryTable.data.map((row) => row.category))),
  ]

  const filteredInvoicesTableData = recentInvoices
    .filter((row) => {
      if (selectedCategory !== 'All' && row.category !== selectedCategory) {
        return false
      }
      const numAmount = Number(row.amount || 0)
      if (minAmount && numAmount < Number(minAmount)) return false
      if (maxAmount && numAmount > Number(maxAmount)) return false
      return true
    })
    .map((row) => ({
      invoiceNo: row.invoiceNo,
      invoiceDate: row.invoiceDate,
      category: row.category,
      amount: `₹${Number(row.amount || 0).toLocaleString('en-IN')}`,
    }))

  const invoicesTable = {
    title: 'Recent Invoices',
    columns: [
      { key: 'invoiceNo', label: 'Invoice No' },
      { key: 'invoiceDate', label: 'Invoice Date' },
      { key: 'category', label: 'Category' },
      { key: 'amount', label: 'Total Amount' },
    ],
    data: filteredInvoicesTableData,
  }

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError('')

      try {
        const params = new URLSearchParams()

        if (selectedCategory && selectedCategory !== 'All') {
          params.set('category', selectedCategory)
        }
        if (dateFrom) params.set('from', dateFrom)
        if (dateTo) params.set('to', dateTo)

        const query = params.toString() ? `?${params.toString()}` : ''

        const [summaryRes, categoryRes, invoicesRes, performanceRes] =
          await Promise.all([
            fetch(`http://localhost:4000/api/summary${query}`),
            fetch(`http://localhost:4000/api/category${query}`),
            fetch(`http://localhost:4000/api/recent-invoices${query}`),
            fetch(`http://localhost:4000/api/performance${query}`),
          ])

        const [
          summaryJson,
          categoryJson,
          invoicesJson,
          performanceJson,
        ] = await Promise.all([
          summaryRes.json(),
          categoryRes.json(),
          invoicesRes.json(),
          performanceRes.json(),
        ])

        if (!summaryRes.ok)
          throw new Error(summaryJson?.error || 'Failed to load summary')
        if (!categoryRes.ok)
          throw new Error(categoryJson?.error || 'Failed to load categories')
        if (!invoicesRes.ok)
          throw new Error(invoicesJson?.error || 'Failed to load invoices')
        if (!performanceRes.ok)
          throw new Error(
            performanceJson?.error || 'Failed to load performance data',
          )

        setSummary(summaryJson)
        setCategoryRows(categoryJson)
        setRecentInvoices(invoicesJson)
        setPerformanceRows(performanceJson)
      } catch (err) {
        setError(err.message || 'Failed to load data')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [selectedCategory, dateFrom, dateTo])

  const handleExport = () => {
    const categoryParam =
      selectedCategory && selectedCategory !== 'All'
        ? `?category=${encodeURIComponent(selectedCategory)}`
        : ''

    window.location.href = `http://localhost:4000/api/export${categoryParam}`
  }

  // Build month-wise performance matrix from performanceRows
  const filteredPerformanceRows =
    selectedCategory && selectedCategory !== 'All'
      ? performanceRows.filter((row) => row.category === selectedCategory)
      : performanceRows

  const monthLabels = Array.from(
    new Set(
      filteredPerformanceRows.map((row) =>
        new Date(row.month).toLocaleString('en-US', {
          month: 'long',
          year: 'numeric',
        }),
      ),
    ),
  ).sort((a, b) => new Date(a) - new Date(b))

  const performanceByCategory = {}
  for (const row of filteredPerformanceRows) {
    const monthLabel = new Date(row.month).toLocaleString('en-US', {
      month: 'long',
      year: 'numeric',
    })
    if (!performanceByCategory[row.category]) {
      performanceByCategory[row.category] = {}
    }
    performanceByCategory[row.category][monthLabel] = Number(row.amount || 0)
  }

  const visiblePerformanceCategories = Object.keys(performanceByCategory)

  return (
    <div className="flex min-h-screen bg-[#f5f7fb] text-slate-900">
      {/* Sidebar */}
      <aside className="relative hidden w-64 max-w-xs flex-col border-r border-slate-200 bg-white px-4 py-6 shadow-sm sm:flex">
        {/* logo + brand */}
        <div className="flex items-center gap-3 px-2">
          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-[#eef0ff] text-base font-semibold text-[#5044E5]">
            <span className="relative z-10">SF</span>
          </div>
          <div className="leading-tight">
            <p className="text-[16px] font-semibold tracking-wide text-slate-900">
              SalesFlow
            </p>
            <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
              Sports Revenue Studio
            </p>
          </div>
        </div>

        {/* quick pulse strip */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
          <div className="absolute inset-y-0 right-0 w-12 bg-[radial-gradient(circle_at_0_50%,rgba(248,250,252,0.8),transparent_55%)] opacity-60" />
          <p className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Live sync
            </span>
            <span className="font-medium">Neon • 2m ago</span>
          </p>
        </div>

        {/* navigation */}
        <nav className="relative mt-6 space-y-1 text-sm font-medium">
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="group flex w-full items-center justify-between rounded-xl bg-gradient-to-r from-[#5044E5] to-[#aa3df0] px-3 py-2.5 text-left text-[13px] text-white shadow-md"
          >
            <span className="inline-flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-[15px]">
                🏠
              </span>
              <span>
                <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-white/80">
                  Home
                </span>
                <span className="block text-[11px] text-white/80">
                  Overview & highlights
                </span>
              </span>
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5044E5]">
              Now
            </span>
          </button>

          <button className="group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] text-slate-700 hover:bg-slate-50">
            <span className="inline-flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-[15px] text-slate-700">
                📊
              </span>
              <span>
                <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Sales performance
                </span>
                <span className="block text-[11px] text-slate-500/90">
                  Division • Coach • Category
                </span>
              </span>
            </span>
            <span className="text-[10px] text-slate-400">Ctrl+1</span>
          </button>

          <button
            type="button"
            onClick={() => setView('upload')}
            className="group flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-[13px] text-rose-50/80 transition hover:bg-white/10"
          >
            <span className="inline-flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-300 text-[15px] text-amber-900">
                ⬆️
              </span>
              <span>
                <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-amber-950/80">
                  Upload CSV
                </span>
                <span className="block text-[11px] text-amber-900/70">
                  Drop new invoice exports
                </span>
              </span>
            </span>
            <span className="flex flex-col items-end text-[10px] text-amber-50/80">
              <span>Last • Today 09:18</span>
              <span className="text-[9px] text-amber-100/80">1,284 rows</span>
            </span>
          </button>
        </nav>

        {/* mini info cards */}
        <div className="relative mt-6 space-y-3 text-[11px] text-rose-50/95">
          <div className="rounded-2xl border border-rose-100/80 bg-white/90 px-3 py-3 text-rose-900 shadow-md shadow-rose-900/10">
            <p className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-400">
                Today
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-700">
                +12.4%
              </span>
            </p>
            <p className="mt-1 text-xs text-rose-500/90">Projected revenue</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">₹1,42,550</p>
            <div className="mt-2 flex items-center justify-between text-[10px] text-rose-400/90">
              <span>86 invoices</span>
              <span>3 pending uploads</span>
            </div>
          </div>

          <div className="rounded-2xl border border-rose-100/80 bg-gradient-to-br from-rose-500 via-rose-400 to-fuchsia-500 px-3 py-3 shadow-inner shadow-rose-900/40">
            <p className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-50">
                Snapshot
              </span>
              <span className="h-1.5 w-10 rounded-full bg-gradient-to-r from-emerald-400 via-yellow-300 to-rose-400" />
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-[10px]">
              <div>
                <p className="text-rose-100/90">Top sport</p>
                <p className="mt-0.5 font-semibold text-white">Swimming</p>
              </div>
              <div>
                <p className="text-rose-100/90">Most active coach</p>
                <p className="mt-0.5 font-semibold text-white">No Coach</p>
              </div>
            </div>
          </div>
        </div>

        {/* org card at bottom */}
        <div className="relative mt-auto rounded-2xl border border-rose-100/80 bg-gradient-to-br from-rose-700 via-rose-600 to-rose-800 px-3 py-3 text-[11px] text-rose-50 shadow-lg shadow-rose-900/50">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-100">
            Org: GVILLE
          </p>
          <p className="mt-1 text-rose-50/90">
            Connect your Neon database to start streaming real sales data and coach
            performance in real time.
          </p>
          <button className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[10px] font-semibold text-rose-700 shadow-sm shadow-rose-900/40">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Link Neon workspace
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        {/* Top bar */}
        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-rose-400">
              Welcome,
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900 sm:text-2xl">
              Sales Performance by Sports Division and Sales Person
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button className="hidden items-center gap-2 rounded-full border border-white/10 bg-slate-950/60 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-brand-400/80 hover:text-brand-100 sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Sync: Neon
            </button>
            <button className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-brand-400/80 hover:text-brand-100">
              <span>☀️</span>
              Light
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-full border border-rose-500 bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white shadow-rose-900/40 shadow-md"
            >
              Export
            </button>
          </div>
        </header>

        {view === 'dashboard' && (
          <>
            {/* KPI cards */}
            <section className="grid gap-3 sm:grid-cols-3 mt-2">
              {kpis.map((kpi) => (
                <StatCard key={kpi.label} {...kpi} />
              ))}
            </section>

            {/* Filters */}
            <section className="mt-4 flex flex-wrap items-center gap-3 text-xs">
              <span className="font-semibold text-slate-600">Category:</span>
              {categoryFilterOptions.map((option) => {
                const active = option === selectedCategory
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSelectedCategory(option)}
                    className={`rounded-full border px-3 py-1 transition text-[11px] ${
                      active
                        ? 'border-[#5044E5] bg-[#5044E5] text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {option}
                  </button>
                )
              })}

              <div className="ml-4 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-600">Date:</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px]"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('')
                    setDateTo('')
                  }}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                >
                  Clear dates
                </button>
              </div>

              <div className="ml-4 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-600">Amount:</span>
                <input
                  type="number"
                  min="0"
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  placeholder="Min"
                  className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px]"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="number"
                  min="0"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  placeholder="Max"
                  className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setMinAmount('')
                    setMaxAmount('')
                  }}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                >
                  Clear amount
                </button>
                <div className="flex flex-wrap gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setMinAmount('0')
                      setMaxAmount('1000')
                    }}
                    className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  >
                    0–1K
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMinAmount('1000')
                      setMaxAmount('5000')
                    }}
                    className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  >
                    1K–5K
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMinAmount('5000')
                      setMaxAmount('')
                    }}
                    className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  >
                    5K+
                  </button>
                </div>
              </div>
            </section>

            {/* Grid with main performance table and side tables */}
            <section className="mt-4 grid gap-4 lg:grid-cols-[2.1fr,1.2fr]">
              <div className="flex flex-col rounded-2xl bg-white shadow-md shadow-rose-100/80 border border-rose-100/80">
                <div className="flex items-center justify-between px-4 py-3 border-b border-rose-100/90 bg-rose-50/60">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Sports Wise Sales Performance
                    </h2>
                    <p className="mt-0.5 text-[11px] text-rose-500/90">
                      Live data from Neon • Month-wise revenue by category.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-rose-700/90">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('All')
                        setDateFrom('')
                        setDateTo('')
                      }}
                      className="rounded-full border border-rose-200 bg-white px-2 py-1 hover:border-rose-300 hover:bg-rose-50"
                    >
                      Reset
                    </button>
                    <button className="rounded-full border border-white/10 bg-slate-950/70 px-2 py-1 hover:border-brand-400/80">
                      Filters
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-rose-100 text-xs">
                    <thead className="bg-rose-50/80">
                      <tr>
                        <th className="sticky left-0 z-10 bg-rose-50/95 px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-rose-400">
                          Category
                        </th>
                        {monthLabels.map((month) => (
                          <th
                            key={month}
                            className="px-4 py-2 text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-rose-400"
                          >
                            {month}
                          </th>
                        ))}
                        <th className="px-4 py-2 text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-rose-400">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rose-50 bg-white">
                      {visiblePerformanceCategories.length === 0 && (
                        <tr>
                          <td
                            colSpan={1 + monthLabels.length + 1}
                            className="px-4 py-4 text-center text-xs text-slate-400"
                          >
                            No performance data yet. Upload a CSV to see month-wise
                            trends.
                          </td>
                        </tr>
                      )}
                      {visiblePerformanceCategories.map((category) => {
                        const byMonth = performanceByCategory[category] || {}
                        const total = monthLabels.reduce(
                          (sum, month) => sum + (byMonth[month] || 0),
                          0,
                        )

                        return (
                          <tr key={category} className="hover:bg-rose-50/80">
                            <td className="sticky left-0 z-10 whitespace-nowrap bg-rose-50/95 px-4 py-2 text-xs font-medium text-slate-900">
                              {category}
                            </td>
                            {monthLabels.map((month) => (
                              <td
                                key={month}
                                className="whitespace-nowrap px-4 py-2 text-right text-xs text-slate-800"
                              >
                                {byMonth[month]
                                  ? `₹${byMonth[month].toLocaleString('en-IN')}`
                                  : '₹0'}
                              </td>
                            ))}
                            <td className="whitespace-nowrap px-4 py-2 text-right text-xs font-semibold text-rose-500">
                              {`₹${total.toLocaleString('en-IN')}`}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

          <div className="space-y-4">
            <SimpleTable
              title={invoicesTable.title}
              columns={invoicesTable.columns}
              data={invoicesTable.data.filter(
                (row) =>
                  selectedCategory === 'All' ||
                  row.category === selectedCategory,
              )}
            />
            <SimpleTable
              title={categoryTable.title}
              columns={categoryTable.columns}
              data={categoryTable.data.filter(
                (row) =>
                  selectedCategory === 'All' ||
                  row.category === selectedCategory,
              )}
            />
          </div>
        </section>
          </>
        )}

        {view === 'upload' && (
          <UploadCsvPanel onUploaded={() => setView('dashboard')} />
        )}
      </main>
    </div>
  )
}

export default App
