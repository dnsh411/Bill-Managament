import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  Settings, Play, Plus, Trash2, HelpCircle,
  Layers, CheckCircle, RefreshCw, AlertCircle
} from 'lucide-react';

const API = 'http://localhost:5000';

function CategorizationRules({ addToast }) {
  const [rules, setRules]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [newKeyword, setNewKeyword] = useState('');
  const [newField, setNewField]     = useState('narration');
  const [newCategory, setNewCategory] = useState('');
  const [running, setRunning]       = useState(false);
  const [totalApplied, setTotalApplied] = useState(
    () => Number(localStorage.getItem('billflow_auto_cat_count') || 0)
  );

  /* ── fetch rules from SQLite ── */
  const fetchRules = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API}/api/categorization-rules`);
      setRules(res.data?.data || []);
    } catch (err) {
      console.error(err);
      if (addToast) addToast('error', 'Sync Failed', 'Could not load rules from database.');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { fetchRules(); }, []);

  /* ── add rule ── */
  const handleAddRule = async (e) => {
    e.preventDefault();
    if (!newKeyword.trim() || !newCategory.trim()) {
      if (addToast) addToast('error', 'Validation Error', 'Keyword and Target Category are required.');
      return;
    }
    try {
      await axios.post(`${API}/api/categorization-rules`, {
        keyword: newKeyword.trim(),
        field:   newField,
        category: newCategory.trim()
      });
      setNewKeyword('');
      setNewCategory('');
      if (addToast) addToast('success', 'Rule Saved', `Rule for "${newKeyword.trim()}" saved to database.`);
      fetchRules();
    } catch (err) {
      if (addToast) addToast('error', 'Failed', err.response?.data?.error || 'Could not save rule.');
    }
  };

  /* ── delete rule ── */
  const handleDeleteRule = async (id) => {
    try {
      await axios.delete(`${API}/api/categorization-rules/${id}`);
      if (addToast) addToast('success', 'Rule Deleted', 'Rule removed from database.');
      fetchRules();
    } catch (err) {
      if (addToast) addToast('error', 'Failed', 'Could not delete rule.');
    }
  };

  /* ── run auto-categorization ── */
  const runCategorization = async () => {
    if (rules.length === 0) {
      if (addToast) addToast('error', 'No Rules', 'Add at least one rule before running.');
      return;
    }
    try {
      setRunning(true);

      // fetch all transactions
      const res = await axios.get(`${API}/api/transactions`);
      const transactions = res.data?.data || res.data || [];

      const updates = [];
      transactions.forEach(t => {
        const matched = rules.find(rule => {
          const val = (t[rule.field] || '').toString().toLowerCase();
          return val.includes(rule.keyword.toLowerCase());
        });
        if (matched && t.category !== matched.category) {
          updates.push({ id: t.id, payload: { ...t, category: matched.category } });
        }
      });

      if (updates.length === 0) {
        if (addToast) addToast('info', 'Nothing to Update', 'All matching transactions are already categorized.');
        return;
      }

      // apply updates
      await Promise.all(
        updates.map(u => axios.put(`${API}/api/transactions/${u.id}`, u.payload))
      );

      const newTotal = totalApplied + updates.length;
      setTotalApplied(newTotal);
      localStorage.setItem('billflow_auto_cat_count', String(newTotal));

      if (addToast) addToast('success', 'Rules Applied', `${updates.length} transaction(s) categorized successfully.`);
    } catch (err) {
      console.error(err);
      if (addToast) addToast('error', 'Execution Failed', 'Could not apply categorization rules.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <h1>Categorization Rules Engine</h1>
          <p>Rules are saved to SQLite — they persist across every restart and refresh.</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={runCategorization}
          disabled={running || rules.length === 0}
        >
          {running
            ? <><RefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }}/> Running...</>
            : <><Play size={16}/> Apply Rules Now</>}
        </button>
      </div>

      {/* KPI row */}
      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Active Rules (DB)</h3>
            <div className="kpi-value" style={{ color: 'var(--color-primary)' }}>{rules.length}</div>
          </div>
          <div className="kpi-icon icon-primary"><Settings size={24}/></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Total Auto-Categorized</h3>
            <div className="kpi-value" style={{ color: 'var(--color-success)' }}>{totalApplied}</div>
          </div>
          <div className="kpi-icon icon-success"><CheckCircle size={24}/></div>
        </div>
        <div className="card kpi-card" style={{ gridColumn: 'span 2' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
            <div className="kpi-icon icon-warning" style={{ flexShrink: 0 }}>
              <HelpCircle size={20}/>
            </div>
            <div>
              <h3 style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>How it works</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-dark)', marginTop: '0.25rem', lineHeight: 1.4 }}>
                Rules are stored in SQLite. When you click "Apply Rules Now", the engine scans every
                transaction. If the selected field contains the keyword, its category is updated via the
                backend API. Rules survive restarts, CMD closes, and database resets (they re-seed on empty).
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Two-column layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '1.5rem', alignItems: 'flex-start' }}>

        {/* Create Rule */}
        <div className="card">
          <h2>Create New Rule</h2>
          <form onSubmit={handleAddRule} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Match column</label>
              <select className="form-input" value={newField} onChange={e => setNewField(e.target.value)}>
                <option value="narration">Narration / Description</option>
                <option value="vendor_name">Vendor / Supplier Name</option>
                <option value="product_name">Product / Item Name</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Contains keyword (case-insensitive)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. AWS, Salary, Rent..."
                value={newKeyword}
                onChange={e => setNewKeyword(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Set category to</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Hosting, Payroll, Utilities..."
                value={newCategory}
                onChange={e => setNewCategory(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ justifyContent: 'center' }}
            >
              <Plus size={16}/> Save Rule to Database
            </button>
          </form>
        </div>

        {/* Rules Table */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, border: 'none', padding: 0 }}>Active Rules</h2>
            <button className="btn btn-secondary" onClick={fetchRules} style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}>
              <RefreshCw size={13}/> Reload
            </button>
          </div>

          {loading ? (
            <div className="loading-overlay" style={{ padding: '2rem' }}>
              <div className="loading-spinner"/>
            </div>
          ) : rules.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2.5rem 0', color: 'var(--text-dark)' }}>
              <AlertCircle size={30} style={{ margin: '0 auto 0.75rem', display: 'block', opacity: 0.4 }}/>
              No rules yet. Create one on the left.
            </div>
          ) : (
            <div className="table-container" style={{ overflowX: 'auto' }}>
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Match Column</th>
                    <th>Keyword</th>
                    <th>Target Category</th>
                    <th style={{ textAlign: 'center' }}>Delete</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map(rule => (
                    <tr key={rule.id}>
                      <td style={{ textTransform: 'capitalize', fontWeight: 500 }}>
                        {(rule.field || 'narration').replace('_', ' ')}
                      </td>
                      <td>
                        <code style={{
                          background: 'var(--bg-input)',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '4px',
                          border: '1px solid var(--border-color)',
                          fontSize: '0.8rem'
                        }}>
                          {rule.keyword}
                        </code>
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--color-primary)', fontWeight: 600 }}>
                          <Layers size={12}/> {rule.category}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem', borderRadius: '6px', color: 'var(--color-danger)', border: 'none', background: 'transparent' }}
                          title="Delete this rule"
                          onClick={() => handleDeleteRule(rule.id)}
                        >
                          <Trash2 size={14}/>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CategorizationRules;
