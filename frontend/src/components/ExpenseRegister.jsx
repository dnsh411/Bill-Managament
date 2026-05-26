import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Search, RefreshCw, X, Download, FileText, TrendingDown, CheckCircle, Clock 
} from 'lucide-react';

const normalizeApiData = (res) => {
  if (Array.isArray(res.data)) return res.data;
  if (res.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

function ExpenseRegister({ addToast }) {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVendor, setSelectedVendor] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedPaymentMode, setSelectedPaymentMode] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Dropdown lists
  const [vendorsList, setVendorsList] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [paymentModesList, setPaymentModesList] = useState([]);

  const API_URL = 'http://localhost:5000/api/transactions';

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get(API_URL);
      const allTxns = normalizeApiData(res);
      
      // Filter only expense transactions (debit_amount > 0)
      const debitTxns = allTxns.filter(t => t.debit_amount > 0);
      setExpenses(debitTxns);

      // Extract unique values for dropdowns
      const vendors = new Set();
      const categories = new Set();
      const pModes = new Set();

      debitTxns.forEach(t => {
        if (t.vendor_name) vendors.add(t.vendor_name);
        if (t.category) categories.add(t.category);
        if (t.payment_mode) pModes.add(t.payment_mode);
      });

      setVendorsList(Array.from(vendors));
      setCategoriesList(Array.from(categories));
      setPaymentModesList(Array.from(pModes));

    } catch (err) {
      console.error(err);
      setError('Could not retrieve expense transactions.');
      if (addToast) {
        addToast('error', 'Sync Failed', 'Failed to retrieve expenses.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedVendor('');
    setSelectedCategory('');
    setSelectedStatus('');
    setSelectedPaymentMode('');
    setStartDate('');
    setEndDate('');
  };

  // Filter logic
  const filteredData = expenses.filter(t => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery || 
      (t.transaction_id && t.transaction_id.toLowerCase().includes(query)) ||
      (t.vendor_name && t.vendor_name.toLowerCase().includes(query)) ||
      (t.narration && t.narration.toLowerCase().includes(query)) ||
      (t.product_name && t.product_name.toLowerCase().includes(query)) ||
      (t.reference_number && t.reference_number.toLowerCase().includes(query));

    const matchesVendor = !selectedVendor || t.vendor_name === selectedVendor;
    const matchesStatus = !selectedStatus || t.status === selectedStatus;
    const matchesCategory = !selectedCategory || t.category === selectedCategory;
    const matchesPaymentMode = !selectedPaymentMode || t.payment_mode === selectedPaymentMode;

    const tDateObj = t.transaction_date ? new Date(t.transaction_date) : null;
    const matchesStartDate = !startDate || (tDateObj && tDateObj >= new Date(startDate));
    const matchesEndDate = !endDate || (tDateObj && tDateObj <= new Date(endDate));

    return matchesSearch && matchesVendor && matchesStatus && matchesCategory && matchesPaymentMode && matchesStartDate && matchesEndDate;
  });

  // KPI Calculations
  const totalDebit = filteredData.reduce((sum, t) => sum + (t.debit_amount || 0), 0);
  const totalPaid = filteredData.filter(t => (t.status || '').toLowerCase() === 'paid')
                                .reduce((sum, t) => sum + (t.debit_amount || 0), 0);
  const totalPending = filteredData.filter(t => (t.status || '').toLowerCase() !== 'paid')
                                  .reduce((sum, t) => sum + (t.debit_amount || 0), 0);

  const formatAmt = (amt) => {
    return `$${Number(amt || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Export to CSV
  const exportCSV = () => {
    if (filteredData.length === 0) return;
    const headers = ["S.No", "Transaction ID", "Date", "Narration", "Vendor/Party", "Category", "Amount (Debit)", "Payment Mode", "Ref Number", "GST Number", "Product Name", "Qty", "Status"];
    
    const rows = filteredData.map((t, idx) => [
      idx + 1,
      t.transaction_id || '-',
      t.transaction_date || '-',
      t.narration || '-',
      t.vendor_name || '-',
      t.category || '-',
      t.debit_amount || 0,
      t.payment_mode || '-',
      t.reference_number || '-',
      t.gst_number || '-',
      t.product_name || '-',
      t.quantity || 0,
      t.status || '-'
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n"
      + rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "expenses_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (addToast) {
      addToast('success', 'Exported', 'Successfully exported expenses to CSV.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <h1>Expense Register Ledger</h1>
          <p>Detailed listing and tracking of all outflows, payouts, and material invoices.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={exportCSV} title="Export to CSV">
            <Download size={16} /> Export CSV
          </button>
          <button className="btn btn-secondary" onClick={fetchExpenses} title="Sync data">
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid" style={{ marginBottom: '1.5rem' }}>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Total Outflows</h3>
            <div className="kpi-value" style={{ color: 'var(--color-danger)' }}>{formatAmt(totalDebit)}</div>
          </div>
          <div className="kpi-icon icon-danger"><TrendingDown size={24} /></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Paid Expenses</h3>
            <div className="kpi-value" style={{ color: 'var(--color-success)' }}>{formatAmt(totalPaid)}</div>
          </div>
          <div className="kpi-icon icon-success"><CheckCircle size={24} /></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Pending / Unpaid</h3>
            <div className="kpi-value" style={{ color: 'var(--color-warning)' }}>{formatAmt(totalPending)}</div>
          </div>
          <div className="kpi-icon icon-warning"><Clock size={24} /></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Total Records</h3>
            <div className="kpi-value">{filteredData.length}</div>
          </div>
          <div className="kpi-icon icon-primary"><FileText size={24} /></div>
        </div>
      </div>

      {/* Filters Card */}
      <div className="card" style={{ flex: 1, padding: '1.25rem' }}>
        <div className="filter-bar">
          <div className="filter-item-search" style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: '10px', top: '11px', color: 'var(--text-dark)' }}>
              <Search size={18} />
            </span>
            <input 
              type="text" 
              className="form-input" 
              placeholder="Search ID, vendor, narration..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '2.25rem' }}
            />
          </div>
          <div className="filter-item">
            <input type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} title="Start Date" />
          </div>
          <div className="filter-item">
            <input type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} title="End Date" />
          </div>
        </div>

        <div className="filter-bar" style={{ marginTop: '0.5rem' }}>
          <div className="filter-item">
            <select className="form-input" value={selectedVendor} onChange={(e) => setSelectedVendor(e.target.value)}>
              <option value="">All Vendors</option>
              {vendorsList.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div className="filter-item">
            <select className="form-input" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
              <option value="">All Categories</option>
              {categoriesList.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="filter-item">
            <select className="form-input" value={selectedPaymentMode} onChange={(e) => setSelectedPaymentMode(e.target.value)}>
              <option value="">All Payment Modes</option>
              {paymentModesList.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="filter-item">
            <select className="form-input" value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Unpaid">Unpaid</option>
            </select>
          </div>
          <div style={{ flexShrink: 0 }}>
            <button className="btn btn-secondary" onClick={clearFilters}>
              Clear
            </button>
          </div>
        </div>

        {loading ? (
          <div className="loading-overlay">
            <div className="loading-spinner"></div>
            <p style={{ marginTop: '1rem' }}>Updating expense table...</p>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--color-danger)' }}>{error}</div>
        ) : filteredData.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-dark)' }}>
            No expenses matching the criteria.
          </div>
        ) : (
          <div className="table-container" style={{ overflowX: 'auto', marginTop: '1rem' }}>
            <table className="custom-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Transaction ID</th>
                  <th>Date</th>
                  <th>Vendor / Party</th>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Payment Mode</th>
                  <th>Ref Number</th>
                  <th>Narration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((t, idx) => (
                  <tr key={t.id || idx}>
                    <td>{idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>{t.transaction_id || '-'}</td>
                    <td>{t.transaction_date || '-'}</td>
                    <td>{t.vendor_name || '-'}</td>
                    <td>{t.category || '-'}</td>
                    <td style={{ fontWeight: 600, color: 'var(--color-danger)' }}>
                      {formatAmt(t.debit_amount)}
                    </td>
                    <td>{t.payment_mode || '-'}</td>
                    <td>{t.reference_number || '-'}</td>
                    <td style={{ maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis' }} title={t.narration}>
                      {t.narration || '-'}
                    </td>
                    <td>
                      <span className={`badge badge-${(t.status || 'pending').toLowerCase()}`}>
                        {t.status || 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default ExpenseRegister;
