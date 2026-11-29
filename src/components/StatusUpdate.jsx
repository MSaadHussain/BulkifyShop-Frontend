import React, { useState } from 'react';
import { FaSearch, FaToggleOn, FaToggleOff, FaCheck, FaTimes } from 'react-icons/fa';
import { api } from '../services/api';
import ProductCard from './ProductCard';
import Currency from './Currency';
import BulkStatusUpdate from './BulkStatusUpdate';

function StatusUpdate() {
    const [mode, setMode] = useState('single'); // 'single' or 'bulk'
    const [lookupMode, setLookupMode] = useState('barcode'); // 'barcode' or 'title'
    const [searchValue, setSearchValue] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    const showMessage = (type, text) => {
        setMessage({ type, text });
        setTimeout(() => setMessage({ type: '', text: '' }), 5000);
    };

    const handleSearch = async () => {
        if (!searchValue.trim()) {
            showMessage('error', `Please enter a ${lookupMode === 'barcode' ? 'barcode' : 'product title'} to search`);
            return;
        }

        setLoading(true);
        setSearchResults([]);
        setSelectedProduct(null);

        try {
            if (lookupMode === 'barcode') {
                // Lookup by barcode
                const result = await api.lookupProduct(searchValue.trim());

                if (result.success) {
                    showMessage('success', `Product found: ${result.data.title}`);
                    setSelectedProduct(result.data);
                } else {
                    showMessage('error', result.error || 'Product not found');
                }
            } else {
                // Lookup by title
                const result = await api.lookupProductByTitle(searchValue.trim());

                if (result.success) {
                    let products = result.data;
                    const searchedTitle = searchValue.trim();

                    if (products.length > 1) {
                        const exactMatches = products.filter(p => p.title === searchedTitle);

                        if (exactMatches.length === 1) {
                            showMessage('success', `Found exact title match: ${exactMatches[0].title}`);
                            setSelectedProduct(exactMatches[0]);
                            return;
                        } else if (exactMatches.length > 1) {
                            products = exactMatches;
                            showMessage('success', `Found ${exactMatches.length} products with exact title match`);
                        } else {
                            showMessage('info', `No exact title match. Found ${products.length} similar products.`);
                        }
                    }

                    if (products.length === 0) {
                        showMessage('error', 'No products found with that title');
                    } else if (products.length === 1) {
                        showMessage('success', 'Found 1 product');
                        setSelectedProduct(products[0]);
                    } else {
                        setSearchResults(products);
                    }
                } else {
                    showMessage('error', result.error || 'Failed to search products');
                }
            }
        } catch (error) {
            showMessage('error', `Error: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleSelectProduct = (product) => {
        setSelectedProduct(product);
        setSearchResults([]);
    };

    const handleStatusUpdate = async (newStatus) => {
        if (!selectedProduct) return;

        setLoading(true);
        try {
            const result = await api.updateStatus(selectedProduct.productId, newStatus);

            if (result.success) {
                showMessage('success', `${selectedProduct.title} set to ${newStatus.toUpperCase()}!`);
                setSelectedProduct({ ...selectedProduct, status: newStatus.toUpperCase() });
            } else {
                const errorMsg = typeof result.error === 'object'
                    ? JSON.stringify(result.error)
                    : (result.error || 'Update failed');
                showMessage('error', errorMsg);
            }
        } catch (error) {
            showMessage('error', `Error: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleReset = () => {
        setSearchValue('');
        setSearchResults([]);
        setSelectedProduct(null);
        setMessage({ type: '', text: '' });
    };

    return (
        <div>
            <h2 style={{ marginBottom: '1.5rem', color: 'var(--primary)' }}>
                <FaToggleOn style={{ marginRight: '0.5rem' }} />
                Update Product Status
            </h2>

            {/* Tab Navigation: Single / Bulk */}
            <div style={{
                display: 'flex',
                borderBottom: '2px solid var(--border)',
                marginBottom: '2rem',
                gap: '0'
            }}>
                <button
                    onClick={() => setMode('single')}
                    style={{
                        flex: 1,
                        padding: '1rem',
                        background: mode === 'single' ? 'var(--surface)' : 'transparent',
                        border: 'none',
                        borderBottom: mode === 'single' ? '3px solid var(--primary)' : '3px solid transparent',
                        color: mode === 'single' ? 'var(--primary)' : 'var(--text-secondary)',
                        fontWeight: mode === 'single' ? '700' : '500',
                        fontSize: '1rem',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                        position: 'relative',
                        marginBottom: '-2px'
                    }}
                >
                    Single Update
                </button>
                <button
                    onClick={() => setMode('bulk')}
                    style={{
                        flex: 1,
                        padding: '1rem',
                        background: mode === 'bulk' ? 'var(--surface)' : 'transparent',
                        border: 'none',
                        borderBottom: mode === 'bulk' ? '3px solid var(--primary)' : '3px solid transparent',
                        color: mode === 'bulk' ? 'var(--primary)' : 'var(--text-secondary)',
                        fontWeight: mode === 'bulk' ? '700' : '500',
                        fontSize: '1rem',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                        position: 'relative',
                        marginBottom: '-2px'
                    }}
                >
                    Bulk Update
                </button>
            </div>

            {/* Content Area */}
            {mode === 'bulk' ? (
                <BulkStatusUpdate />
            ) : (
                <>
                    {/* Lookup Mode Toggle */}
                    <div style={{ marginBottom: '1.5rem' }}>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', fontSize: '0.95rem' }}>
                            Lookup Product By:
                        </label>
                        <div style={{ display: 'flex', gap: '0', borderRadius: '10px', overflow: 'hidden', border: '2px solid var(--border)' }}>
                            <button
                                onClick={() => { setLookupMode('barcode'); handleReset(); }}
                                disabled={loading}
                                style={{
                                    flex: 1,
                                    padding: '0.75rem 1rem',
                                    background: lookupMode === 'barcode' ? 'var(--primary)' : 'var(--surface)',
                                    color: lookupMode === 'barcode' ? '#fff' : 'var(--text-secondary)',
                                    border: 'none',
                                    fontWeight: lookupMode === 'barcode' ? '700' : '500',
                                    fontSize: '0.95rem',
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    transition: 'all 0.3s ease'
                                }}
                            >
                                🔢 By Barcode
                            </button>
                            <button
                                onClick={() => { setLookupMode('title'); handleReset(); }}
                                disabled={loading}
                                style={{
                                    flex: 1,
                                    padding: '0.75rem 1rem',
                                    background: lookupMode === 'title' ? 'var(--primary)' : 'var(--surface)',
                                    color: lookupMode === 'title' ? '#fff' : 'var(--text-secondary)',
                                    border: 'none',
                                    fontWeight: lookupMode === 'title' ? '700' : '500',
                                    fontSize: '0.95rem',
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    transition: 'all 0.3s ease'
                                }}
                            >
                                📝 By Title
                            </button>
                        </div>
                    </div>

                    {/* Messages */}
                    {message.text && (
                        <div className={`message message-${message.type}`} style={{ marginBottom: '1.5rem' }}>
                            {message.type === 'success' ? <FaCheck /> : <FaTimes />}
                            <span>{message.text}</span>
                        </div>
                    )}

                    {/* Search Section */}
                    {!selectedProduct && (
                        <div className="section" style={{ marginBottom: '2rem' }}>
                            <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem' }}>
                                <FaSearch style={{ marginRight: '0.5rem' }} />
                                {lookupMode === 'barcode' ? 'Enter Product Barcode' : 'Search Product by Title'}
                            </h3>

                            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
                                <input
                                    type="text"
                                    className="input"
                                    placeholder={lookupMode === 'barcode' ? 'Enter barcode...' : 'Enter product title...'}
                                    value={searchValue}
                                    onChange={(e) => setSearchValue(e.target.value)}
                                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                                    disabled={loading}
                                    style={{ flex: 1 }}
                                />
                                <button
                                    className="btn btn-primary"
                                    onClick={handleSearch}
                                    disabled={loading || !searchValue.trim()}
                                >
                                    {loading ? 'Searching...' : 'Search'}
                                </button>
                            </div>

                            {/* Search Results (title mode - multiple results) */}
                            {searchResults.length > 0 && (
                                <div>
                                    <h4 style={{ marginBottom: '1rem', fontSize: '1rem', color: 'var(--text-secondary)' }}>
                                        Select a product to update its status:
                                    </h4>
                                    <div style={{
                                        display: 'grid',
                                        gap: '1rem',
                                        maxHeight: '400px',
                                        overflowY: 'auto',
                                        padding: '0.5rem'
                                    }}>
                                        {searchResults.map((product, index) => (
                                            <div
                                                key={index}
                                                onClick={() => handleSelectProduct(product)}
                                                style={{
                                                    padding: '1rem',
                                                    border: '2px solid var(--border)',
                                                    borderRadius: '8px',
                                                    cursor: 'pointer',
                                                    transition: 'all 0.3s ease',
                                                    backgroundColor: 'var(--bg-secondary)'
                                                }}
                                                onMouseEnter={(e) => {
                                                    e.currentTarget.style.borderColor = 'var(--primary)';
                                                    e.currentTarget.style.transform = 'translateY(-2px)';
                                                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
                                                }}
                                                onMouseLeave={(e) => {
                                                    e.currentTarget.style.borderColor = 'var(--border)';
                                                    e.currentTarget.style.transform = 'translateY(0)';
                                                    e.currentTarget.style.boxShadow = 'none';
                                                }}
                                            >
                                                <div style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'flex-start',
                                                    gap: '1rem'
                                                }}>
                                                    <div style={{ flex: 1 }}>
                                                        <h5 style={{
                                                            marginBottom: '0.5rem',
                                                            color: 'var(--primary)',
                                                            fontSize: '1rem'
                                                        }}>
                                                            {product.title}
                                                        </h5>
                                                        <div style={{
                                                            fontSize: '0.9rem',
                                                            color: 'var(--text-secondary)',
                                                            display: 'flex',
                                                            flexDirection: 'column',
                                                            gap: '0.25rem'
                                                        }}>
                                                            <div>
                                                                <strong>Status:</strong>{' '}
                                                                <span style={{
                                                                    color: product.status === 'ACTIVE' ? '#10b981' : product.status === 'ARCHIVED' ? '#f59e0b' : '#ef4444',
                                                                    fontWeight: '700'
                                                                }}>
                                                                    {product.status}
                                                                </span>
                                                            </div>
                                                            <div>
                                                                <strong>Price:</strong> <Currency amount={product.price} />
                                                            </div>
                                                            {product.barcode && (
                                                                <div>
                                                                    <strong>Barcode:</strong> {product.barcode}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {product.imageUrl && (
                                                        <img
                                                            src={product.imageUrl}
                                                            alt={product.title}
                                                            style={{
                                                                width: '80px',
                                                                height: '80px',
                                                                objectFit: 'cover',
                                                                borderRadius: '4px'
                                                            }}
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Selected Product + Status Toggle */}
                    {selectedProduct && (
                        <div>
                            <button
                                className="btn btn-secondary"
                                onClick={handleReset}
                                style={{ marginBottom: '1.5rem' }}
                            >
                                ← Search Different Product
                            </button>

                            <div className="section" style={{ marginBottom: '1.5rem' }}>
                                <ProductCard product={selectedProduct} />
                            </div>

                            <div className="section">
                                <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem' }}>
                                    <FaToggleOn style={{ marginRight: '0.5rem' }} />
                                    Update Status
                                </h3>

                                <div style={{ marginBottom: '1rem' }}>
                                    <label className="label">Current Status:</label>
                                    <div style={{
                                        padding: '0.75rem',
                                        backgroundColor: 'var(--bg-secondary)',
                                        borderRadius: '6px',
                                        fontSize: '1.1rem',
                                        fontWeight: '700',
                                        color: selectedProduct.status === 'ACTIVE' ? '#10b981' : selectedProduct.status === 'ARCHIVED' ? '#f59e0b' : '#ef4444'
                                    }}>
                                        {selectedProduct.status === 'ACTIVE' ? (
                                            <><FaToggleOn style={{ marginRight: '0.5rem' }} /> ACTIVE</>
                                        ) : selectedProduct.status === 'ARCHIVED' ? (
                                            <><FaToggleOff style={{ marginRight: '0.5rem' }} /> ARCHIVED (Unlisted)</>
                                        ) : (
                                            <><FaToggleOff style={{ marginRight: '0.5rem' }} /> DRAFT</>
                                        )}
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                                    <button
                                        className="btn"
                                        onClick={() => handleStatusUpdate('active')}
                                        disabled={loading || selectedProduct.status === 'ACTIVE'}
                                        style={{
                                            flex: 1,
                                            minWidth: '140px',
                                            background: selectedProduct.status === 'ACTIVE' ? 'var(--surface)' : '#10b981',
                                            borderColor: '#10b981',
                                            color: selectedProduct.status === 'ACTIVE' ? 'var(--text-secondary)' : '#fff',
                                            opacity: selectedProduct.status === 'ACTIVE' ? 0.5 : 1
                                        }}
                                    >
                                        {loading ? 'Updating...' : (
                                            <><FaToggleOn style={{ marginRight: '0.5rem' }} /> Set to ACTIVE</>
                                        )}
                                    </button>
                                    <button
                                        className="btn"
                                        onClick={() => handleStatusUpdate('draft')}
                                        disabled={loading || selectedProduct.status === 'DRAFT'}
                                        style={{
                                            flex: 1,
                                            minWidth: '140px',
                                            background: selectedProduct.status === 'DRAFT' ? 'var(--surface)' : '#ef4444',
                                            borderColor: '#ef4444',
                                            color: selectedProduct.status === 'DRAFT' ? 'var(--text-secondary)' : '#fff',
                                            opacity: selectedProduct.status === 'DRAFT' ? 0.5 : 1
                                        }}
                                    >
                                        {loading ? 'Updating...' : (
                                            <><FaToggleOff style={{ marginRight: '0.5rem' }} /> Set to DRAFT</>
                                        )}
                                    </button>
                                    <button
                                        className="btn"
                                        onClick={() => handleStatusUpdate('archived')}
                                        disabled={loading || selectedProduct.status === 'ARCHIVED'}
                                        style={{
                                            flex: 1,
                                            minWidth: '140px',
                                            background: selectedProduct.status === 'ARCHIVED' ? 'var(--surface)' : '#f59e0b',
                                            borderColor: '#f59e0b',
                                            color: selectedProduct.status === 'ARCHIVED' ? 'var(--text-secondary)' : '#fff',
                                            opacity: selectedProduct.status === 'ARCHIVED' ? 0.5 : 1
                                        }}
                                    >
                                        {loading ? 'Updating...' : (
                                            <><FaToggleOff style={{ marginRight: '0.5rem' }} /> Set to ARCHIVED</>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Instructions */}
                    {!selectedProduct && searchResults.length === 0 && (
                        <div className="section" style={{
                            backgroundColor: 'var(--bg-secondary)',
                            border: '2px dashed var(--border)',
                            textAlign: 'center',
                            padding: '2rem'
                        }}>
                            <FaSearch size={48} style={{ color: 'var(--text-tertiary)', marginBottom: '1rem' }} />
                            <h3 style={{ marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
                                How to Update Product Status
                            </h3>
                            <p style={{ color: 'var(--text-tertiary)', lineHeight: '1.6' }}>
                                1. Choose to look up by <strong>Barcode</strong> or <strong>Title</strong><br />
                                2. Enter the barcode or product title and search<br />
                                3. Select a product (if multiple results)<br />
                                4. Click "Set to ACTIVE", "Set to DRAFT", or "Set to ARCHIVED" (unlist)
                            </p>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export default StatusUpdate;
