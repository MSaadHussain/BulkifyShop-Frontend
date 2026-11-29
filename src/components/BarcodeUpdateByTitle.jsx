import React, { useState } from 'react';
import { FaSearch, FaBarcode, FaCheck, FaTimes, FaClone, FaUser } from 'react-icons/fa';
import { api } from '../services/api';
import ProductCard from './ProductCard';
import Currency from './Currency';
import BulkBarcodeUpdateByTitle from './BulkBarcodeUpdateByTitle';

function BarcodeUpdateByTitle() {
    const [mode, setMode] = useState('single'); // 'single' or 'bulk'
    const [searchTitle, setSearchTitle] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [newBarcode, setNewBarcode] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    // Multi-update state
    const [multiMode, setMultiMode] = useState(false);
    const [multiProducts, setMultiProducts] = useState([]); // [{...product, newBarcode: '', selected: true, updated: false}]
    const [multiUpdating, setMultiUpdating] = useState(false);

    const showMessage = (type, text) => {
        setMessage({ type, text });
        setTimeout(() => setMessage({ type: '', text: '' }), 5000);
    };


    const handleSearch = async () => {
        if (!searchTitle.trim()) {
            showMessage('error', 'Please enter a product title to search');
            return;
        }

        setLoading(true);
        setMultiProducts([]);
        try {
            const result = await api.lookupProductByTitle(searchTitle.trim());

            if (result.success) {
                let products = result.data;
                const searchedTitle = searchTitle.trim();

                if (multiMode) {
                    // In multi mode, show all matching products with barcode inputs
                    const exactMatches = products.filter(p =>
                        p.title.toLowerCase() === searchedTitle.toLowerCase()
                    );

                    const productsToShow = exactMatches.length > 0 ? exactMatches : products;

                    if (productsToShow.length === 0) {
                        showMessage('error', 'No products found with that title');
                    } else {
                        const multiList = productsToShow.map(p => ({
                            ...p,
                            newBarcode: '',
                            selected: true,
                            updated: false,
                            updating: false,
                            error: null
                        }));
                        setMultiProducts(multiList);
                        showMessage('success', `Found ${productsToShow.length} product${productsToShow.length > 1 ? 's' : ''} matching "${searchedTitle}"`);
                    }
                    setSearchResults([]);
                    setSelectedProduct(null);
                } else {
                    // Single mode - existing logic
                    if (products.length > 1) {
                        const exactMatches = products.filter(p =>
                            p.title === searchedTitle
                        );

                        if (exactMatches.length === 1) {
                            showMessage('success', `Found exact title match: ${exactMatches[0].title}`);
                            handleSelectProduct(exactMatches[0]);
                            return;
                        } else if (exactMatches.length > 1) {
                            products = exactMatches;
                            showMessage('success', `Found ${exactMatches.length} products with exact title match`);
                        } else {
                            showMessage('info', `No exact title match. Found ${products.length} similar products. Please select one.`);
                        }
                    }

                    setSearchResults(products);

                    if (products.length === 0) {
                        showMessage('error', 'No products found with that title');
                    } else if (products.length === 1) {
                        showMessage('success', 'Found 1 product');
                        handleSelectProduct(products[0]);
                    }
                }
            } else {
                showMessage('error', result.error || 'Failed to search products');
                setSearchResults([]);
                setMultiProducts([]);
            }
        } catch (error) {
            showMessage('error', `Error: ${error.message}`);
            setSearchResults([]);
            setMultiProducts([]);
        } finally {
            setLoading(false);
        }
    };

    const handleSelectProduct = (product) => {
        setSelectedProduct(product);
        setNewBarcode(product.barcode || '');
        setSearchResults([]);
    };

    const handleUpdateBarcode = async () => {
        if (!selectedProduct) {
            showMessage('error', 'Please select a product first');
            return;
        }

        if (!newBarcode.trim()) {
            showMessage('error', 'Please enter a barcode');
            return;
        }

        setLoading(true);
        try {
            const result = await api.updateBarcode(
                selectedProduct.variantId,
                newBarcode.trim()
            );

            if (result.success) {
                showMessage('success', 'Barcode updated successfully!');
                setSelectedProduct({ ...selectedProduct, barcode: newBarcode.trim() });
            } else {
                showMessage('error', result.error || 'Failed to update barcode');
            }
        } catch (error) {
            showMessage('error', `Error: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    // Multi-update handlers
    const handleMultiBarcodeChange = (index, value) => {
        setMultiProducts(prev => prev.map((p, i) =>
            i === index ? { ...p, newBarcode: value } : p
        ));
    };

    const handleMultiToggleSelect = (index) => {
        setMultiProducts(prev => prev.map((p, i) =>
            i === index ? { ...p, selected: !p.selected } : p
        ));
    };

    const handleMultiUpdateAll = async () => {
        const toUpdate = multiProducts.filter(p => p.selected && p.newBarcode.trim());

        if (toUpdate.length === 0) {
            showMessage('error', 'Please enter barcodes for at least one selected product');
            return;
        }

        setMultiUpdating(true);
        let successCount = 0;
        let failCount = 0;

        // Update each product sequentially
        for (let i = 0; i < multiProducts.length; i++) {
            const product = multiProducts[i];
            if (!product.selected || !product.newBarcode.trim()) continue;

            // Mark as updating
            setMultiProducts(prev => prev.map((p, idx) =>
                idx === i ? { ...p, updating: true } : p
            ));

            try {
                const result = await api.updateBarcode(product.variantId, product.newBarcode.trim());
                if (result.success) {
                    successCount++;
                    setMultiProducts(prev => prev.map((p, idx) =>
                        idx === i ? { ...p, updating: false, updated: true, barcode: product.newBarcode.trim(), error: null } : p
                    ));
                } else {
                    failCount++;
                    setMultiProducts(prev => prev.map((p, idx) =>
                        idx === i ? { ...p, updating: false, error: result.error || 'Failed' } : p
                    ));
                }
            } catch (error) {
                failCount++;
                setMultiProducts(prev => prev.map((p, idx) =>
                    idx === i ? { ...p, updating: false, error: error.message } : p
                ));
            }
        }

        setMultiUpdating(false);
        if (failCount === 0) {
            showMessage('success', `All ${successCount} barcode(s) updated successfully!`);
        } else {
            showMessage('error', `${successCount} succeeded, ${failCount} failed`);
        }
    };

    const handleReset = () => {
        setSearchTitle('');
        setSearchResults([]);
        setSelectedProduct(null);
        setNewBarcode('');
        setMultiProducts([]);
        setMessage({ type: '', text: '' });
    };

    return (
        <div>
            <h2 style={{ marginBottom: '1.5rem', color: 'var(--primary)' }}>
                <FaBarcode style={{ marginRight: '0.5rem' }} />
                Update Barcode by Product Title
            </h2>

            {/* Tab Navigation */}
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
                <BulkBarcodeUpdateByTitle />
            ) : (
                <>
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
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: '1rem'
                            }}>
                                <h3 style={{ fontSize: '1.1rem' }}>
                                    <FaSearch style={{ marginRight: '0.5rem' }} />
                                    Search Product by Title
                                </h3>

                                {/* Multi-Update Toggle */}
                                <button
                                    onClick={() => {
                                        setMultiMode(!multiMode);
                                        setMultiProducts([]);
                                        setSearchResults([]);
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.5rem',
                                        padding: '0.5rem 1rem',
                                        borderRadius: '8px',
                                        border: multiMode ? '2px solid var(--primary)' : '2px solid var(--border)',
                                        background: multiMode
                                            ? 'linear-gradient(135deg, rgba(59,130,246,0.1), rgba(147,51,234,0.1))'
                                            : 'var(--bg-secondary)',
                                        color: multiMode ? 'var(--primary)' : 'var(--text-secondary)',
                                        cursor: 'pointer',
                                        fontWeight: multiMode ? '700' : '500',
                                        fontSize: '0.85rem',
                                        transition: 'all 0.3s ease'
                                    }}
                                    title="Enable to update barcodes for multiple products with the same title"
                                >
                                    <FaClone />
                                    {multiMode ? 'Multi-Update ON' : 'Multi-Update'}
                                </button>
                            </div>

                            {multiMode && (
                                <div style={{
                                    padding: '0.75rem 1rem',
                                    background: 'linear-gradient(135deg, rgba(59,130,246,0.08), rgba(147,51,234,0.08))',
                                    borderRadius: '8px',
                                    marginBottom: '1rem',
                                    fontSize: '0.85rem',
                                    color: 'var(--text-secondary)',
                                    border: '1px solid rgba(59,130,246,0.2)'
                                }}>
                                    💡 <strong>Multi-Update mode:</strong> Search a title and all matching products will be shown.
                                    Enter individual barcodes for each product and update them all at once.
                                </div>
                            )}

                            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
                                <input
                                    type="text"
                                    className="input"
                                    placeholder="Enter product title..."
                                    value={searchTitle}
                                    onChange={(e) => setSearchTitle(e.target.value)}
                                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                                    disabled={loading}
                                    style={{ flex: 1 }}
                                />
                                <button
                                    className="btn btn-primary"
                                    onClick={handleSearch}
                                    disabled={loading || !searchTitle.trim()}
                                >
                                    {loading ? 'Searching...' : 'Search'}
                                </button>
                            </div>

                            {/* Single mode: Search Results */}
                            {!multiMode && searchResults.length > 0 && (
                                <div>
                                    <h4 style={{ marginBottom: '1rem', fontSize: '1rem', color: 'var(--text-secondary)' }}>
                                        Select a product to update its barcode:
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
                                                                <strong>Current Barcode:</strong> {product.barcode || 'Not set'}
                                                            </div>
                                                            <div>
                                                                <strong>Price:</strong> <Currency amount={product.price} />
                                                            </div>
                                                            <div>
                                                                <strong>Status:</strong> {product.status}
                                                            </div>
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

                            {/* Multi mode: All products with barcode inputs */}
                            {multiMode && multiProducts.length > 0 && (
                                <div>
                                    <div style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        marginBottom: '1rem'
                                    }}>
                                        <h4 style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>
                                            {multiProducts.length} product{multiProducts.length > 1 ? 's' : ''} found — enter barcodes:
                                        </h4>
                                        <span style={{
                                            fontSize: '0.85rem',
                                            color: 'var(--text-tertiary)'
                                        }}>
                                            {multiProducts.filter(p => p.selected).length} selected
                                        </span>
                                    </div>

                                    <div style={{
                                        display: 'grid',
                                        gap: '1rem',
                                        maxHeight: '500px',
                                        overflowY: 'auto',
                                        padding: '0.25rem'
                                    }}>
                                        {multiProducts.map((product, index) => (
                                            <div
                                                key={product.productId || index}
                                                style={{
                                                    padding: '1rem',
                                                    border: product.updated
                                                        ? '2px solid #22c55e'
                                                        : product.error
                                                            ? '2px solid #ef4444'
                                                            : product.selected
                                                                ? '2px solid var(--primary)'
                                                                : '2px solid var(--border)',
                                                    borderRadius: '10px',
                                                    backgroundColor: product.updated
                                                        ? 'rgba(34,197,94,0.05)'
                                                        : product.error
                                                            ? 'rgba(239,68,68,0.05)'
                                                            : 'var(--bg-secondary)',
                                                    opacity: product.selected ? 1 : 0.6,
                                                    transition: 'all 0.3s ease'
                                                }}
                                            >
                                                <div style={{
                                                    display: 'flex',
                                                    alignItems: 'flex-start',
                                                    gap: '1rem'
                                                }}>
                                                    {/* Checkbox */}
                                                    <div
                                                        onClick={() => !product.updated && handleMultiToggleSelect(index)}
                                                        style={{
                                                            width: '24px',
                                                            height: '24px',
                                                            borderRadius: '6px',
                                                            border: product.selected
                                                                ? '2px solid var(--primary)'
                                                                : '2px solid var(--border)',
                                                            backgroundColor: product.selected ? 'var(--primary)' : 'transparent',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            cursor: product.updated ? 'default' : 'pointer',
                                                            flexShrink: 0,
                                                            marginTop: '0.25rem',
                                                            transition: 'all 0.2s ease'
                                                        }}
                                                    >
                                                        {product.selected && (
                                                            <FaCheck
                                                                size={12}
                                                                color="white"
                                                            />
                                                        )}
                                                    </div>

                                                    {/* Image */}
                                                    {product.imageUrl && (
                                                        <img
                                                            src={product.imageUrl}
                                                            alt={product.title}
                                                            style={{
                                                                width: '60px',
                                                                height: '60px',
                                                                objectFit: 'cover',
                                                                borderRadius: '6px',
                                                                flexShrink: 0
                                                            }}
                                                        />
                                                    )}

                                                    {/* Info + barcode input */}
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <div style={{
                                                            fontWeight: '600',
                                                            fontSize: '0.95rem',
                                                            marginBottom: '0.25rem',
                                                            color: product.updated ? '#22c55e' : 'var(--text-primary)'
                                                        }}>
                                                            {product.title}
                                                            {product.updated && <FaCheck style={{ marginLeft: '0.5rem', color: '#22c55e' }} />}
                                                        </div>
                                                        <div style={{
                                                            fontSize: '0.8rem',
                                                            color: 'var(--text-tertiary)',
                                                            marginBottom: '0.5rem',
                                                            display: 'flex',
                                                            gap: '1rem',
                                                            flexWrap: 'wrap'
                                                        }}>
                                                            <span>
                                                                Current: <strong style={{ fontFamily: 'monospace' }}>
                                                                    {product.barcode || 'Not set'}
                                                                </strong>
                                                            </span>
                                                            <span>Price: <Currency amount={product.price} /></span>
                                                            <span>Status: {product.status}</span>
                                                            <span>ID: {product.productId}</span>
                                                        </div>

                                                        {/* Barcode input */}
                                                        {!product.updated && (
                                                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                                                <input
                                                                    type="text"
                                                                    className="input"
                                                                    placeholder="Enter new barcode..."
                                                                    value={product.newBarcode}
                                                                    onChange={(e) => handleMultiBarcodeChange(index, e.target.value)}
                                                                    disabled={!product.selected || multiUpdating}
                                                                    style={{
                                                                        flex: 1,
                                                                        padding: '0.5rem 0.75rem',
                                                                        fontSize: '0.9rem',
                                                                        fontFamily: 'monospace'
                                                                    }}
                                                                />
                                                                {product.updating && (
                                                                    <span style={{
                                                                        fontSize: '0.8rem',
                                                                        color: 'var(--primary)',
                                                                        whiteSpace: 'nowrap'
                                                                    }}>
                                                                        Updating...
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* Error message */}
                                                        {product.error && (
                                                            <div style={{
                                                                fontSize: '0.8rem',
                                                                color: '#ef4444',
                                                                marginTop: '0.25rem'
                                                            }}>
                                                                ❌ {product.error}
                                                            </div>
                                                        )}

                                                        {/* Success */}
                                                        {product.updated && (
                                                            <div style={{
                                                                fontSize: '0.8rem',
                                                                color: '#22c55e',
                                                                marginTop: '0.25rem',
                                                                fontFamily: 'monospace'
                                                            }}>
                                                                ✅ Updated to: {product.barcode}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Update All Button */}
                                    {!multiProducts.every(p => p.updated) && (
                                        <div style={{ marginTop: '1.5rem' }}>
                                            <button
                                                className="btn btn-primary"
                                                onClick={handleMultiUpdateAll}
                                                disabled={
                                                    multiUpdating ||
                                                    multiProducts.filter(p => p.selected && p.newBarcode.trim()).length === 0
                                                }
                                                style={{
                                                    width: '100%',
                                                    padding: '0.85rem',
                                                    fontSize: '1rem',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '0.5rem'
                                                }}
                                            >
                                                <FaBarcode />
                                                {multiUpdating
                                                    ? 'Updating Barcodes...'
                                                    : `Update ${multiProducts.filter(p => p.selected && p.newBarcode.trim()).length} Barcode(s)`
                                                }
                                            </button>
                                        </div>
                                    )}

                                    {/* All done */}
                                    {multiProducts.length > 0 && multiProducts.every(p => p.updated || !p.selected) && (
                                        <div style={{
                                            marginTop: '1.5rem',
                                            textAlign: 'center'
                                        }}>
                                            <button
                                                className="btn btn-secondary"
                                                onClick={handleReset}
                                                style={{ marginTop: '0.5rem' }}
                                            >
                                                ← Search New Title
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Single mode: Update Barcode Section */}
                    {!multiMode && selectedProduct && (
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
                                    <FaBarcode style={{ marginRight: '0.5rem' }} />
                                    Update Barcode
                                </h3>

                                <div style={{ marginBottom: '1rem' }}>
                                    <label className="label">Current Barcode:</label>
                                    <div style={{
                                        padding: '0.75rem',
                                        backgroundColor: 'var(--bg-secondary)',
                                        borderRadius: '6px',
                                        fontFamily: 'monospace',
                                        fontSize: '1.1rem',
                                        color: 'var(--text-secondary)'
                                    }}>
                                        {selectedProduct.barcode || 'Not set'}
                                    </div>
                                </div>

                                <div style={{ marginBottom: '1.5rem' }}>
                                    <label className="label">New Barcode:</label>
                                    <input
                                        type="text"
                                        className="input"
                                        placeholder="Enter new barcode..."
                                        value={newBarcode}
                                        onChange={(e) => setNewBarcode(e.target.value)}
                                        disabled={loading}
                                    />
                                </div>

                                <button
                                    className="btn btn-primary"
                                    onClick={handleUpdateBarcode}
                                    disabled={loading || !newBarcode.trim() || newBarcode === selectedProduct.barcode}
                                    style={{ width: '100%' }}
                                >
                                    {loading ? 'Updating...' : 'Update Barcode'}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Instructions */}
                    {!selectedProduct && searchResults.length === 0 && multiProducts.length === 0 && (
                        <div className="section" style={{
                            backgroundColor: 'var(--bg-secondary)',
                            border: '2px dashed var(--border)',
                            textAlign: 'center',
                            padding: '2rem'
                        }}>
                            <FaSearch size={48} style={{ color: 'var(--text-tertiary)', marginBottom: '1rem' }} />
                            <h3 style={{ marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
                                How to Update Barcodes
                            </h3>
                            <p style={{ color: 'var(--text-tertiary)', lineHeight: '1.6' }}>
                                1. Enter a product title or partial title in the search box<br />
                                2. Select a product from the search results<br />
                                3. Enter the new barcode value<br />
                                4. Click "Update Barcode" to save changes<br /><br />
                                <strong>💡 Tip:</strong> Enable <strong>Multi-Update</strong> to update barcodes for
                                multiple products with the same title at once.
                            </p>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export default BarcodeUpdateByTitle;
