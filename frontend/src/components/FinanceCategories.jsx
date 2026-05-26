import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  Layers, RefreshCw, DollarSign, Activity, TrendingDown, Tag,
  ArrowRight, Plus, Trash2, X, Calendar, User
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts';

const API = 'http://localhost:5000';
const COLORS = ['#6366f1','#0ea5e9','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899','#f43f5e','#14b8a6'];

function FinanceCategories({ addToast }) {
  const [masterCategories, setMasterCategories] = useState([]);
  const [transactions, setTransactions]         = useState([]);
  const [categoriesData, setCategoriesData]     = useState([]);
  const [loading, setLoading]                   = useState(true);
  const [selectedCat, setSelectedCat]           = useState(null);
  const [newCatName, setNewCatName]             = useState('');
  const [addingCat, setAddingCat]               = useState(false);

  /* ── helpers ── */
  const fmt = (n) =>
    `$${Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`;

  const buildCategoryStats = useCallback((cats, txns) => {
    const map = {};
    // seed every master category so it always appears, even with $0
    cats.forEach(c => {
      map[c.name] = { category: c.name, id: c.id, debit: 0, credit: 0, txCount: 0, transactions: [] };
    });
    // accumulate from live transactions
    txns.forEach(t => {
      const key = t.category || 'Uncategorized';
      if (!map[key]) map[key] = { category: key, id: null, debit: 0, credit: 0, txCount: 0, transactions: [] };
      map[key].debit   += (t.debit_amount  || 0);
      map[key].credit  += (t.credit_amount || 0);
      map[key].txCount += 1;
      map[key].transactions.push(t);
    });
    return Object.values(map).sort((a,b) => b.debit - a.debit);
  }, []);

  /* ── fetch ── */
  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [catRes, txRes] = await Promise.all([
        axios.get(`${API}/api/finance-categories`),
        axios.get(`${API}/api/transactions`)
      ]);
      const cats  = catRes.data?.data  || [];
      const txns  = txRes.data?.data   || txRes.data || [];
      setMasterCategories(cats);
      setTransactions(txns);
      const stats = buildCategoryStats(cats, txns);
      setCategoriesData(stats);
      if (!selectedCat && stats.length) setSelectedCat(stats[0].category);
    } catch (err) {
      console.error(err);
      if (addToast) addToast('error','Sync Failed','Could not load category data.');
    } finally {
      setLoading(false);
    }
  }, [buildCategoryStats, selectedCat, addToast]);

  useEffect(() => { fetchAll(); }, []);

  /* ── add category ── */
  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      setAddingCat(true);
      await axios.post(`${API}/api/finance-categories`, { name: newCatName.trim() });
      setNewCatName('');
      if (addToast) addToast('success','Category Added', `"${newCatName.trim()}" saved to database.`);
      fetchAll();
    } catch (err) {
      if (addToast) addToast('error','Failed',err.response?.data?.error || 'Could not add category.');
    } finally {
      setAddingCat(false);
    }
  };

  /* ── delete category ── */
  const handleDeleteCategory = async (id, name) => {
    if (!id) { if(addToast) addToast('error','Cannot Delete','This category came from a transaction, not the master list.'); return; }
    try {
      await axios.delete(`${API}/api/finance-categories/${id}`);
      if (addToast) addToast('success','Deleted', `"${name}" removed.`);
      if (selectedCat === name) setSelectedCat(null);
      fetchAll();
    } catch (err) {
      if (addToast) addToast('error','Failed','Could not delete category.');
    }
  };

  /* ── derived ── */
  const totalCategories  = categoriesData.length;
  const highestSpend     = categoriesData[0] || null;
  const totalDebit       = categoriesData.reduce((s,c) => s + c.debit,  0);
  const totalTxCount     = categoriesData.reduce((s,c) => s + c.txCount,0);
  const activeDetail     = categoriesData.find(c => c.category === selectedCat);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <h1>Finance Categories Manager</h1>
          <p>SQLite-backed master list — data persists across every restart.</p>
        </div>
        <button className="btn btn-secondary" onClick={fetchAll}><RefreshCw size={16}/> Sync</button>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-info"><h3>Active Categories</h3>
            <div className="kpi-value" style={{color:'var(--color-primary)'}}>{totalCategories}</div></div>
          <div className="kpi-icon icon-primary"><Layers size={24}/></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info"><h3>Top Spending Category</h3>
            <div className="kpi-value" style={{color:'var(--color-danger)'}}>{fmt(highestSpend?.debit)}</div>
            <div style={{fontSize:'0.78rem',color:'var(--text-muted)',marginTop:'0.2rem'}}>{highestSpend?.category||'—'}</div>
          </div>
          <div className="kpi-icon icon-danger"><TrendingDown size={24}/></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info"><h3>Total Tracked Outflows</h3>
            <div className="kpi-value">{fmt(totalDebit)}</div></div>
          <div className="kpi-icon icon-success"><DollarSign size={24}/></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info"><h3>Total Transactions</h3>
            <div className="kpi-value">{totalTxCount}</div></div>
          <div className="kpi-icon icon-info"><Activity size={24}/></div>
        </div>
      </div>

      {/* Add category form */}
      <div className="card" style={{padding:'1.25rem'}}>
        <h3 style={{marginBottom:'1rem',fontSize:'1rem',fontWeight:600,display:'flex',alignItems:'center',gap:'0.5rem'}}>
          <Plus size={16} color="var(--color-primary)"/> Add New Finance Category
        </h3>
        <form onSubmit={handleAddCategory} style={{display:'flex',gap:'0.75rem',flexWrap:'wrap'}}>
          <input
            className="form-input"
            style={{flex:1,minWidth:'200px'}}
            placeholder="e.g. Research & Development"
            value={newCatName}
            onChange={e => setNewCatName(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={addingCat || !newCatName.trim()}>
            <Plus size={16}/> {addingCat ? 'Saving...' : 'Add Category'}
          </button>
        </form>
      </div>

      {loading ? (
        <div className="loading-overlay"><div className="loading-spinner"/><p style={{marginTop:'1rem'}}>Loading categories...</p></div>
      ) : (
        <>
          {/* Chart + Rankings */}
          <div className="charts-grid" style={{gridTemplateColumns:'1.2fr 0.8fr',gap:'1.5rem'}}>
            <div className="card chart-card">
              <h2>Outflow Distribution by Category</h2>
              <div style={{width:'100%',height:300}}>
                {categoriesData.some(c=>c.debit>0) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoriesData.filter(c=>c.debit>0)} margin={{top:10,right:10,left:10,bottom:40}}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false}/>
                      <XAxis dataKey="category" stroke="var(--text-dark)" fontSize={10} tickLine={false} angle={-30} textAnchor="end"/>
                      <YAxis stroke="var(--text-dark)" fontSize={11} tickLine={false} axisLine={false}/>
                      <Tooltip formatter={v=>[`$${v.toFixed(2)}`,'Spent']}
                        contentStyle={{backgroundColor:'#161e31',border:'1px solid var(--border-color)',borderRadius:'8px',color:'#fff'}}/>
                      <Bar dataKey="debit" name="Outflows" radius={[4,4,0,0]}>
                        {categoriesData.filter(c=>c.debit>0).map((_,i) => (
                          <Cell key={i} fill={COLORS[i%COLORS.length]}/>
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',color:'var(--text-dark)'}}>
                    No spending data yet. Upload transactions to populate charts.
                  </div>
                )}
              </div>
            </div>

            {/* Rankings list */}
            <div className="card" style={{display:'flex',flexDirection:'column'}}>
              <h2>Category List</h2>
              <div style={{display:'flex',flexDirection:'column',gap:'0.5rem',overflowY:'auto',flex:1,maxHeight:'320px'}}>
                {categoriesData.map((c,idx) => (
                  <div key={c.category}
                    onClick={() => setSelectedCat(c.category)}
                    style={{
                      display:'flex',alignItems:'center',justifyContent:'space-between',
                      padding:'0.65rem 0.75rem',borderRadius:'10px',cursor:'pointer',
                      border:'1px solid',
                      borderColor: selectedCat===c.category ? 'rgba(99,102,241,0.4)' : 'var(--border-color)',
                      background: selectedCat===c.category ? 'rgba(99,102,241,0.07)' : 'rgba(255,255,255,0.01)',
                      transition:'var(--transition-smooth)'
                    }}>
                    <div style={{display:'flex',alignItems:'center',gap:'0.65rem'}}>
                      <div style={{width:'22px',height:'22px',borderRadius:'5px',
                        background:COLORS[idx%COLORS.length]+'22',color:COLORS[idx%COLORS.length],
                        display:'flex',alignItems:'center',justifyContent:'center',fontSize:'0.7rem',fontWeight:700}}>
                        {idx+1}
                      </div>
                      <div>
                        <div style={{fontWeight:600,fontSize:'0.82rem'}}>{c.category}</div>
                        <div style={{fontSize:'0.72rem',color:'var(--text-muted)'}}>{c.txCount} txns</div>
                      </div>
                    </div>
                    <div style={{display:'flex',alignItems:'center',gap:'0.4rem'}}>
                      <span style={{fontWeight:600,fontSize:'0.82rem',color:c.debit>0?'var(--color-danger)':'var(--text-muted)'}}>{fmt(c.debit)}</span>
                      {c.id && (
                        <button
                          className="btn btn-secondary"
                          style={{padding:'0.2rem',borderRadius:'5px',color:'var(--color-danger)',border:'none',background:'transparent'}}
                          title="Delete category"
                          onClick={e=>{e.stopPropagation();handleDeleteCategory(c.id,c.category);}}
                        ><Trash2 size={12}/></button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Transactions detail panel */}
          {activeDetail && (
            <div className="card" style={{padding:'1.5rem'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'1rem',borderBottom:'1px solid var(--border-color)',paddingBottom:'0.75rem'}}>
                <h3 style={{margin:0,padding:0,border:'none',display:'flex',alignItems:'center',gap:'0.5rem'}}>
                  <Tag size={18} color="var(--color-primary)"/>
                  Transactions in <span style={{color:'var(--color-primary)',marginLeft:'0.4rem'}}>{activeDetail.category}</span>
                </h3>
                <div style={{fontSize:'0.8rem',color:'var(--text-muted)'}}>
                  Spent: <strong style={{color:'var(--color-danger)'}}>{fmt(activeDetail.debit)}</strong>
                  &nbsp;|&nbsp;Received: <strong style={{color:'var(--color-success)'}}>{fmt(activeDetail.credit)}</strong>
                </div>
              </div>
              {activeDetail.transactions.length === 0 ? (
                <div style={{textAlign:'center',padding:'2rem',color:'var(--text-dark)'}}>
                  No transactions in this category yet.
                </div>
              ) : (
                <div className="table-container" style={{overflowX:'auto',maxHeight:'320px'}}>
                  <table className="custom-table">
                    <thead style={{position:'sticky',top:0,zIndex:5,background:'var(--bg-card)'}}>
                      <tr>
                        <th>Date</th><th>Transaction ID</th><th>Vendor</th>
                        <th>Narration</th><th>Debit</th><th>Credit</th><th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeDetail.transactions.map((t,i) => (
                        <tr key={t.id||i}>
                          <td><span style={{display:'flex',alignItems:'center',gap:'0.3rem',fontSize:'0.8rem',color:'var(--text-muted)'}}><Calendar size={11}/>{t.transaction_date||'—'}</span></td>
                          <td style={{fontWeight:600}}>{t.transaction_id||'—'}</td>
                          <td><span style={{display:'flex',alignItems:'center',gap:'0.3rem'}}><User size={11} style={{color:'var(--text-dark)'}}/>{t.vendor_name||'—'}</span></td>
                          <td style={{maxWidth:'220px',overflow:'hidden',textOverflow:'ellipsis'}} title={t.narration}>{t.narration||'—'}</td>
                          <td style={{color:t.debit_amount>0?'var(--color-danger)':'inherit',fontWeight:t.debit_amount>0?600:'normal'}}>
                            {t.debit_amount>0?fmt(t.debit_amount):'—'}
                          </td>
                          <td style={{color:t.credit_amount>0?'var(--color-success)':'inherit',fontWeight:t.credit_amount>0?600:'normal'}}>
                            {t.credit_amount>0?fmt(t.credit_amount):'—'}
                          </td>
                          <td><span className={`badge badge-${(t.status||'pending').toLowerCase()}`}>{t.status||'Pending'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default FinanceCategories;
