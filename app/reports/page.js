'use client';

import { useState, useEffect, useMemo } from 'react';

const BORDER = '#1e1e16';
const TEXT   = '#d8d4c8';
const FAINT  = '#3a3830';
const DARK   = '#1e1e16';

const TABS = [
  { key: 'products', label: 'Products' },
  { key: 'customers', label: 'Customer List' },
  { key: 'visits', label: 'Successful Visits' },
  { key: 'quotations', label: 'Quotations Sent' },
  { key: 'paid', label: 'Paid Quotations' },
  { key: 'pending', label: 'Pending Visits' },
  { key: 'stock', label: 'Stock In / Out' },
];

const fmtRp = (n) =>
  n || n === 0 ? `Rp ${Number(n).toLocaleString('id-ID')}` : '—';

const fmtDate = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  if (isNaN(date)) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const fmtMonth = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  if (isNaN(date)) return '—';
  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
};

function statusOf(product) {
  const tersedia = Math.max(0, (product.quantity || 0) - (product.stokDiHold || 0));
  if (tersedia <= 0) return 'Out of Stock';
  if (tersedia <= (product.minStock || 0)) return 'Low Stock';
  return 'In Stock';
}

const statusColor = {
  'Low Stock': { bg: '#a1631c', fg: '#ffffff' },
  'In Stock': { bg: '#1f6b3f', fg: '#ffffff' },
  'Out of Stock': { bg: '#9a2b2b', fg: '#ffffff' },
  'Overdue': { bg: '#9a2b2b', fg: '#ffffff' },
  'Due': { bg: '#a1631c', fg: '#ffffff' },
  'Paid': { bg: '#1f6b3f', fg: '#ffffff' },
  'Sent': { bg: '#2f5d8a', fg: '#ffffff' },
  'Draft': { bg: '#3a3830', fg: '#ffffff' },
  'Out': { bg: '#9a2b2b', fg: '#ffffff' },
  'In': { bg: '#1f6b3f', fg: '#ffffff' },
  'Adjust': { bg: '#a1631c', fg: '#ffffff' },
};

/* ---------------- Small UI bits ---------------- */

function TabButton({ active, children, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: active ? DARK : 'transparent',
        color: active ? '#ffffff' : DARK,
        border: `0.5px solid ${BORDER}`,
        padding: '7px 12px',
        fontSize: 8,
        fontWeight: active ? 700 : 500,
        letterSpacing: '0.15em',
        textTransform: 'uppercase',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </button>
  );
}

function ActionButton({ children, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        background: 'transparent',
        color: disabled ? FAINT : DARK,
        border: `0.5px solid ${BORDER}`,
        padding: '7px 14px',
        fontSize: 8,
        fontWeight: 600,
        letterSpacing: '0.15em',
        textTransform: 'uppercase',
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      {children}
    </button>
  );
}

function StatusPill({ status }) {
  const c = statusColor[status] || { bg: '#2a2a22', fg: TEXT };
  return (
    <span style={{
      background: c.bg,
      color: c.fg,
      fontSize: 8,
      fontWeight: 700,
      letterSpacing: '0.1em',
      textTransform: 'uppercase',
      padding: '3px 8px',
      borderRadius: 3,
      whiteSpace: 'nowrap',
    }}>
      {status}
    </span>
  );
}

function Checkbox({ checked, onChange, label }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={label}
      onClick={(e) => e.stopPropagation()}
      style={{ cursor: 'pointer', accentColor: '#9a2b2b' }}
    />
  );
}

/* ---------------- Report builders ---------------- */

function buildReport(tab, { products, customers, quotations, movements }) {
  if (tab === 'products') {
    return {
      columns: ['#', 'Product Name', 'Category', 'Stock', 'Min Stock', 'Price', 'Status'],
      rows: products.map((p, i) => ({
        id: p._id,
        cells: [i + 1, p.name || '—', p.category || '—', p.quantity ?? 0, p.minStock ?? 0, fmtRp(p.price), statusOf(p)],
        pill: 6,
        raw: p,
      })),
    };
  }

  if (tab === 'customers') {
    return {
      columns: ['#', 'Customer Name', 'Kota', 'Phone', 'Unit Type', 'Last Visit', 'Next Visit', 'Status'],
      rows: customers.map((c, i) => ({
        id: c._id,
        cells: [i + 1, c.customerName || '—', c.kota || '—', c.phone || '—', c.unitType || '—', fmtDate(c.lastVisitDate), fmtDate(c.nextVisitDate), c.status || '—'],
        raw: c,
      })),
    };
  }

  if (tab === 'visits') {
    const rows = [];
    customers.forEach((c) => {
      (c.visitHistory || []).forEach((v, idx) => {
        rows.push({
          id: `${c._id}-${idx}`,
          date: v.date,
          cells: [fmtDate(v.date), c.customerName || '—', c.kota || '—', c.unitType || '—', v.warranty ? (v.warranty === 'free' ? 'Free' : 'Paid') : '—', v.notes || '—'],
          raw: { customer: c, visit: v },
        });
      });
    });
    rows.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    return { columns: ['Date', 'Customer', 'Kota', 'Unit Type', 'Type', 'Notes'], rows };
  }

  if (tab === 'quotations') {
    return {
      columns: ['#', 'Ref No', 'Rev', 'Customer', 'Project', 'Month', 'Date', 'Total', 'Status'],
      rows: quotations.map((q, i) => ({
        id: q._id,
        cells: [i + 1, q.refNo || '—', q.revision || 0, q.clientName || '—', q.project || '—', fmtMonth(q.quoteDate), fmtDate(q.quoteDate), fmtRp(q.grandTotal), q.status || '—'],
        pill: 8,
        raw: q,
      })),
    };
  }

  if (tab === 'paid') {
    const paid = quotations.filter((q) => q.status === 'Paid');
    return {
      columns: ['#', 'Month', 'Ref No', 'Customer', 'Project', 'Date', 'Total'],
      rows: paid.map((q, i) => ({
        id: q._id,
        cells: [i + 1, fmtMonth(q.quoteDate), q.refNo || '—', q.clientName || '—', q.project || '—', fmtDate(q.quoteDate), fmtRp(q.grandTotal)],
        raw: q,
      })),
    };
  }

  if (tab === 'pending') {
    const now = Date.now();
    const rows = customers
      .filter((c) => c.nextVisitDate)
      .map((c) => {
        const due = new Date(c.nextVisitDate).getTime();
        return {
          id: c._id,
          dueDate: due,
          cells: [
            fmtDate(c.nextVisitDate),
            fmtMonth(c.nextVisitDate),
            c.customerName || '—',
            c.kota || '—',
            c.unitType || '—',
            c.phone || '—',
            due < now ? 'Overdue' : 'Due',
          ],
          pill: 6,
          raw: c,
        };
      })
      .sort((a, b) => a.dueDate - b.dueDate);
    return { columns: ['Next Visit', 'Month', 'Customer', 'Area', 'Unit Type', 'Phone', 'Status'], rows };
  }

  if (tab === 'stock') {
    return {
      columns: ['#', 'Date', 'Product', 'Type', 'Qty', 'Before', 'After', 'Reference', 'Note'],
      rows: movements.map((m, i) => ({
        id: m._id,
        cells: [i + 1, fmtDate(m.date), m.productName || '—', m.type || '—', m.quantity ?? 0, m.before ?? '—', m.after ?? '—', m.refNo || '—', m.note || '—'],
        pill: 3,
        raw: m,
      })),
    };
  }

  return { columns: [], rows: [] };
}

/* ---------------- Filters ---------------- */

function statusOfRow(tab, row) {
  if (tab === 'products') return statusOf(row.raw)
  if (tab === 'visits') {
    const w = row.raw?.visit?.warranty
    return w === 'free' ? 'Free' : w === 'paid' ? 'Paid' : ''
  }
  if (tab === 'paid') return 'Paid'
  if (tab === 'pending') return row.cells[6] || ''
  if (tab === 'stock') return row.raw?.type || ''
  return row.raw?.status || ''
}

function dateOfRow(tab, row) {
  if (tab === 'visits') return row.raw?.visit?.date
  if (tab === 'quotations' || tab === 'paid') return row.raw?.quoteDate
  if (tab === 'customers' || tab === 'pending') return row.raw?.nextVisitDate
  if (tab === 'stock') return row.raw?.date
  return null
}

function monthKeyOf(value) {
  const date = new Date(value)
  if (!value || isNaN(date)) return '__none__'
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function monthLabelOf(key) {
  if (key === '__none__') return 'No date'
  const [year, month] = key.split('-')
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
}

function applyFilters(report, tab, { text, status, month }) {
  const needle = text.trim().toLowerCase()
  return {
    ...report,
    rows: report.rows.filter((row) => {
      if (needle && !row.cells.join(' ').toLowerCase().includes(needle)) return false
      const rowStatus = statusOfRow(tab, row)
      if (status === '__blank__' && rowStatus) return false
      if (status && status !== '__blank__' && rowStatus !== status) return false
      if (month && monthKeyOf(dateOfRow(tab, row)) !== month) return false
      return true
    }),
  }
}

/* ---------------- Generic table ---------------- */

function ReportTable({ report, tab, selected, toggleRow, toggleAll, emptyText }) {
  if (report.rows.length === 0) {
    return <div style={{ color: FAINT, fontSize: 11, padding: '40px 0', textAlign: 'center' }}>{emptyText || 'No data found.'}</div>;
  }

  const allChecked = report.rows.every((r) => selected[`${tab}:${r.id}`]);
  const someChecked = report.rows.some((r) => selected[`${tab}:${r.id}`]);

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
      <thead>
        <tr style={{ borderBottom: `0.5px solid ${BORDER}` }}>
          <th style={{ width: 28, padding: '10px 4px' }}>
            <Checkbox
              checked={allChecked}
              onChange={() => toggleAll(tab, report.rows.map((r) => r.id), !allChecked)}
              label="Select all rows"
            />
          </th>
          {report.columns.map((h) => (
            <th key={h} style={{ textAlign: 'left', padding: '10px 8px', color: FAINT, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 400 }}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {report.rows.map((row, idx) => (
          <tr key={row.id || idx} style={{ borderBottom: `0.5px solid ${BORDER}` }}>
            <td style={{ padding: '10px 4px' }}>
              <Checkbox
                checked={!!selected[`${tab}:${row.id}`]}
                onChange={() => toggleRow(tab, row.id)}
                label={`Select row ${idx + 1}`}
              />
            </td>
            {row.cells.map((cell, cIdx) => (
              <td key={cIdx} style={{ padding: '10px 8px', color: cIdx === 0 ? FAINT : TEXT, fontWeight: cIdx === 1 && (tab === 'products' || tab === 'customers') ? 500 : 400 }}>
                {row.pill === cIdx ? <StatusPill status={String(cell)} /> : String(cell ?? '—')}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {someChecked && (
        <tfoot>
          <tr>
            <td colSpan={report.columns.length + 1} style={{ padding: '8px 8px', color: FAINT, fontSize: 9 }}>
              Exports will include the selected rows only.
            </td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}

/* ---------------- Main Page ---------------- */

export default function ReportsPage() {
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState({});
  const [filterText, setFilterText] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterMonth, setFilterMonth] = useState('');

  async function fetchData(isBackground = false) {
    if (!isBackground) setLoading(true);
    setError(null);
    try {
      const [pRes, cRes, qRes, mRes] = await Promise.all([
        fetch('/api/products', { cache: 'no-store' }),
        fetch('/api/maintenance', { cache: 'no-store' }),
        fetch('/api/quotations', { cache: 'no-store' }),
        fetch('/api/stock-movements', { cache: 'no-store' }),
      ]);
      const [pJson, cJson, qJson, mJson] = await Promise.all([pRes.json(), cRes.json(), qRes.json(), mRes.json()]);
      const fresh = {
        products: pJson.data || [],
        customers: cJson.data || [],
        quotations: qJson.data || [],
        movements: mJson.data || [],
      };
      setProducts(fresh.products);
      setCustomers(fresh.customers);
      setQuotations(fresh.quotations);
      setMovements(fresh.movements);
      return fresh;
    } catch (err) {
      setError(err.message || 'Failed to load data');
      return { products, customers, quotations, movements };
    } finally {
      if (!isBackground) setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function load(isBackground = false) {
      if (cancelled) return;
      await fetchData(isBackground);
    }
    load(false);
    const interval = setInterval(() => load(true), 5000);
    const onFocus = () => load(true);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') load(true);
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const data = useMemo(
    () => ({ products, customers, quotations, movements }),
    [products, customers, quotations, movements]
  );
  const baseReport = useMemo(() => buildReport(tab, data), [tab, data]);
  const statusOptions = useMemo(
    () => Array.from(new Set(baseReport.rows.map((r) => statusOfRow(tab, r)))).sort(),
    [baseReport, tab]
  );
  const monthOptions = useMemo(
    () => Array.from(new Set(baseReport.rows.map((r) => monthKeyOf(dateOfRow(tab, r))))).sort().reverse(),
    [baseReport, tab]
  );
  const report = useMemo(
    () => applyFilters(baseReport, tab, { text: filterText, status: filterStatus, month: filterMonth }),
    [baseReport, tab, filterText, filterStatus, filterMonth]
  );

  const toggleRow = (tabKey, id) =>
    setSelected((prev) => {
      const key = `${tabKey}:${id}`;
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = true;
      return next;
    });

  const toggleAll = (tabKey, ids, check) =>
    setSelected((prev) => {
      const next = { ...prev };
      ids.forEach((id) => {
        if (check) next[`${tabKey}:${id}`] = true;
        else delete next[`${tabKey}:${id}`];
      });
      return next;
    });

  const clearSelection = () =>
    setSelected((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => { if (k.startsWith(`${tab}:`)) delete next[k]; });
      return next;
    });

  const isEmpty = report.rows.length === 0;
  const selectedCount = report.rows.filter((r) => selected[`${tab}:${r.id}`]).length;

  /* ---------- Excel export ---------- */
  const downloadExcel = async () => {
    setDownloading(true);
    try {
      const fresh = await fetchData(true);
      const freshReport = buildReport(tab, fresh);
      const hasSel = hasSelection(selected, tab);
      const filteredReport = applyFilters(freshReport, tab, { text: filterText, status: filterStatus, month: filterMonth });
      const rows = filteredReport.rows.filter((r) => !hasSel || selected[`${tab}:${r.id}`]);
      const XLSX = await import('xlsx');
      const objects = rows.map((r) => {
        const o = {};
        freshReport.columns.forEach((col, i) => { o[col] = r.cells[i]; });
        return o;
      });

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(objects.length ? objects : [{ 'No rows selected': '' }]), 'Report');

      if (tab === 'products') {
        const chosen = new Set(rows.map((r) => r.raw._id));
        const remarkRows = [];
        fresh.products.forEach((p) => {
          if (hasSel && !chosen.has(p._id)) return;
          (p.remarks || []).forEach((r) => remarkRows.push({
            'Product Name': p.name,
            'Customer Name': r.customerName,
            'Quantity Sold': r.quantitySold,
            'Amount (Rp)': r.amount,
            'Note': r.note || '',
            'Date': fmtDate(r.date),
          }));
        });
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(remarkRows.length ? remarkRows : [{ 'No remarks yet': '' }]), 'Sales Remarks');
      }

      if (tab === 'customers') {
        const chosen = new Set(rows.map((r) => r.raw._id));
        const visitRows = [];
        fresh.customers.forEach((c) => {
          if (hasSel && !chosen.has(c._id)) return;
          (c.visitHistory || []).forEach((v, i) => visitRows.push({
            'Customer Name': c.customerName,
            'Visit #': i + 1,
            'Date': fmtDate(v.date),
            'Type': v.warranty || '',
            'Notes': v.notes || '',
          }));
        });
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(visitRows.length ? visitRows : [{ 'No visit history yet': '' }]), 'Visit History');
      }

      XLSX.writeFile(wb, `${tab}-report-${Date.now()}.xlsx`);
    } catch (err) {
      console.error('Excel export failed:', err);
      alert('Excel export failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setDownloading(false);
    }
  };

  /* ---------- PDF export ---------- */
  const downloadPDF = async () => {
    setDownloading(true);
    try {
      const fresh = await fetchData(true);
      const freshReport = buildReport(tab, fresh);
      const hasSel = hasSelection(selected, tab);
      const filteredReport = applyFilters(freshReport, tab, { text: filterText, status: filterStatus, month: filterMonth });
      const rows = filteredReport.rows.filter((r) => !hasSel || selected[`${tab}:${r.id}`]);
      const { jsPDF } = await import('jspdf');
      const autoTable = (await import('jspdf-autotable')).default;
      const doc = new jsPDF({ orientation: 'landscape' });
      doc.setFontSize(14);
      doc.text(TABS.find((t) => t.key === tab)?.label || 'Report', 14, 14);
      autoTable(doc, {
        startY: 20,
        head: [freshReport.columns],
        body: rows.map((r) => r.cells.map((c) => String(c ?? '—'))),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [30, 30, 22] },
      });
      doc.save(`${tab}-report-${Date.now()}.pdf`);
    } catch (err) {
      console.error('PDF export failed:', err);
      alert('PDF export failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh' }}>
      <div style={{ padding: '18px 28px 14px', borderBottom: `0.5px solid ${BORDER}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 40, fontWeight: 700, color: '#000000', letterSpacing: '0.02em' }}>
          Reports
        </div>
      </div>

      <div style={{ padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {TABS.map((t) => (
            <TabButton key={t.key} active={tab === t.key} onClick={() => { setTab(t.key); setFilterText(''); setFilterStatus(''); setFilterMonth(''); }}>{t.label}</TabButton>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {selectedCount > 0 && (
            <button onClick={clearSelection} style={{ background: 'transparent', border: 'none', color: '#9a2b2b', fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', cursor: 'pointer' }}>
              Clear {selectedCount} selected
            </button>
          )}
          <ActionButton onClick={downloadPDF} disabled={loading || downloading || isEmpty}>
            {downloading ? 'Fetching Latest…' : 'Download PDF'}
          </ActionButton>
          <ActionButton onClick={downloadExcel} disabled={loading || downloading || isEmpty}>
            {downloading ? 'Fetching Latest…' : 'Download Excel'}
          </ActionButton>
        </div>
      </div>

      <div style={{ padding: '0 24px 40px' }}>
        {loading && <div style={{ color: FAINT, fontSize: 11, padding: '40px 0', textAlign: 'center' }}>Loading…</div>}
        {!loading && error && <div style={{ color: '#e05c5c', fontSize: 11, padding: '40px 0', textAlign: 'center' }}>{error}</div>}
        {!loading && !error && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '0 0 12px' }}>
            <input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Search this report…"
              style={{ padding: '6px 10px', border: '1px solid #d1ccc0', borderRadius: 4, fontSize: 10, background: '#fff', color: '#111', minWidth: 180 }}
            />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{ padding: '6px 10px', border: '1px solid #d1ccc0', borderRadius: 4, fontSize: 10, background: '#fff', color: '#111' }}>
              <option value="">All statuses</option>
              {statusOptions.filter(Boolean).map((s) => <option key={s}>{s}</option>)}
              {statusOptions.includes('') && <option value="__blank__">No status</option>}
            </select>
            {monthOptions.some((m) => m !== '__none__') && (
              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                style={{ padding: '6px 10px', border: '1px solid #d1ccc0', borderRadius: 4, fontSize: 10, background: '#fff', color: '#111' }}>
                <option value="">All months</option>
                {monthOptions.map((m) => <option key={m} value={m}>{monthLabelOf(m)}</option>)}
              </select>
            )}
            {(filterText || filterStatus || filterMonth) && (
              <button
                onClick={() => { setFilterText(''); setFilterStatus(''); setFilterMonth(''); }}
                style={{ padding: '6px 10px', border: '1px solid #d1ccc0', borderRadius: 4, fontSize: 9, background: 'transparent', color: '#9a2b2b', cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Reset
              </button>
            )}
          </div>
        )}
        {!loading && !error && (
          <ReportTable
            report={report}
            tab={tab}
            selected={selected}
            toggleRow={toggleRow}
            toggleAll={toggleAll}
            emptyText={tab === 'stock' ? 'No stock movements yet. Movements appear after a stock change or invoice.' : undefined}
          />
        )}
      </div>
    </div>
  );
}

function hasSelection(selected, tab) {
  return Object.keys(selected).some((k) => k.startsWith(`${tab}:`));
}
