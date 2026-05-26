import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Search, RefreshCw, Tag, AlertTriangle, Layers, DollarSign, Package 
} from 'lucide-react';

function Category({ addToast }) {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [categoriesList, setCategoriesList] = useState([]);

  const API_URL = 'http://localhost:5000/api/inventory';

  const fetchInventory = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get(API_URL);
      const data = res.data || [];
      setInventory(data);

      // Extract unique categories
      const categories = new Set();
      data.forEach(item => {
        if (item.category) categories.add(item.category);
      });
      setCategoriesList(Array.from(categories));
    } catch (err) {
      console.error(err);
      setError('Could not retrieve inventory items.');
      if (addToast) {
        addToast('error', 'Sync Failed', 'Failed to retrieve inventory data.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const handleRefresh = () => {
    fetchInventory();
    if (addToast) {
      addToast('info', 'Refreshing', 'Updating inventory records.');
    }
  };

  // Filter logic
  const filteredData = inventory.filter(item => {
    const matchesSearch = !searchQuery || 
      (item.product_name && item.product_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.vendor_name && item.vendor_name.toLowerCase().includes(searchQuery.toLowerCase()));
      
    const matchesCategory = !selectedCategory || item.category === selectedCategory;
    
    return matchesSearch && matchesCategory;
  });

  // Calculate Metrics
  const totalStockValue = filteredData.reduce((acc, curr) => acc + (curr.total_stock_value || 0), 0);
  const totalQuantity = filteredData.reduce((acc, curr) => acc + (curr.quantity || 0), 0);
  const lowStockCount = filteredData.filter(item => item.quantity < 10).length;
  const activeCategoriesCount = new Set(filteredData.map(item => item.category).filter(Boolean)).size;

  const formatAmt = (amt) => {
    return `$${Number(amt || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <h1>Inventory & Categories Ledger</h1>
          <p>Real-time tracking of material stocks, cost average, and category allocations.</p>
        </div>
        <button className="btn btn-secondary" onClick={handleRefresh} title="Refresh Data">
          <RefreshCw size={16} /> Sync
        </button>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid" style={{ marginBottom: '1.5rem' }}>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Total Stock Value</h3>
            <div className="kpi-value" style={{ color: 'var(--color-primary)' }}>{formatAmt(totalStockValue)}</div>
          </div>
          <div className="kpi-icon icon-primary"><DollarSign size={24} /></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Total Stock Qty</h3>
            <div className="kpi-value">{totalQuantity.toLocaleString()}</div>
          </div>
          <div className="kpi-icon icon-info"><Package size={24} /></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Active Categories</h3>
            <div className="kpi-value">{activeCategoriesCount}</div>
          </div>
          <div className="kpi-icon icon-success"><Layers size={24} /></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Low Stock Alerts</h3>
            <div className="kpi-value" style={{ color: lowStockCount > 0 ? 'var(--color-danger)' : 'inherit' }}>
              {lowStockCount}
            </div>
          </div>
          <div className={`kpi-icon ${lowStockCount > 0 ? 'icon-danger' : 'icon-warning'}`}>
            <AlertTriangle size={24} />
          </div>
        </div>
      </div>

      {/* Filters and List */}
      <div className="card" style={{ flex: 1, padding: '1.25rem' }}>
        <div className="filter-bar">
          <div className="filter-item-search" style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: '10px', top: '11px', color: 'var(--text-dark)' }}>
              <Search size={18} />
            </span>
            <input 
              type="text" 
              className="form-input" 
              placeholder="Search products or vendors..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '2.25rem' }}
            />
          </div>
          <div className="filter-item">
            <select 
              className="form-input" 
              value={selectedCategory} 
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="">All Categories</option>
              {categoriesList.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div style={{ flexShrink: 0 }}>
            <button 
              className="btn btn-secondary" 
              onClick={() => { setSearchQuery(''); setSelectedCategory(''); }}
            >
              Clear
            </button>
          </div>
        </div>

        {loading ? (
          <div className="loading-overlay">
            <div className="loading-spinner"></div>
            <p style={{ marginTop: '1rem' }}>Updating inventory view...</p>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--color-danger)' }}>{error}</div>
        ) : filteredData.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-dark)' }}>
            No inventory items found. Upload spreadsheets to populate inventory automatically.
          </div>
        ) : (
          <div className="table-container" style={{ overflowX: 'auto' }}>
            <table className="custom-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th>Stock Level</th>
                  <th>Avg Unit Price</th>
                  <th>Total Asset Value</th>
                  <th>Preferred Supplier</th>
                  <th>Last Purchase Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((item, idx) => {
                  const isLowStock = item.quantity < 10;
                  return (
                    <tr key={item.id || idx}>
                      <td>{idx + 1}</td>
                      <td style={{ fontWeight: 600 }}>{item.product_name}</td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}>
                          <Tag size={12} style={{ color: 'var(--color-primary)' }} />
                          {item.category || 'Uncategorized'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ 
                            fontWeight: 600,
                            color: isLowStock ? 'var(--color-danger)' : 'inherit'
                          }}>
                            {item.quantity} {item.unit || 'pcs'}
                          </span>
                          {isLowStock && (
                            <span 
                              className="badge badge-unpaid" 
                              style={{ 
                                padding: '0.1rem 0.4rem', 
                                fontSize: '0.65rem', 
                                display: 'inline-flex', 
                                alignItems: 'center', 
                                gap: '0.2rem' 
                              }}
                              title="Low Stock Warning (< 10 units)"
                            >
                              <AlertTriangle size={10} /> LOW
                            </span>
                          )}
                        </div>
                      </td>
                      <td>{formatAmt(item.average_price)}</td>
                      <td style={{ fontWeight: 600 }}>{formatAmt(item.total_stock_value)}</td>
                      <td>{item.vendor_name || '-'}</td>
                      <td>{item.last_purchase_date || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default Category;
