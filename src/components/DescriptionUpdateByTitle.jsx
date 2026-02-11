import React, { useState } from 'react';
import { FaSearch, FaFileAlt, FaCheck, FaTimes, FaBan } from 'react-icons/fa';
import { api } from '../services/api';
import ProductCard from './ProductCard';
import Currency from './Currency';
import BulkDescriptionUpdateByTitle from './BulkDescriptionUpdateByTitle';

function DescriptionUpdateByTitle() {
    const [mode, setMode] = useState('single'); // 'single' or 'bulk'
    const [searchTitle, setSearchTitle] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [newDescription, setNewDescription] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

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
        try {
            const result = await api.lookupProductByTitle(searchTitle.trim());

            if (result.success) {
                let products = result.data;
                const searchedTitle = searchTitle.trim();

                // If multiple products found, try to find exact title match
                if (products.length > 1) {
                    const exactMatches = products.filter(p =>
                        p.title === searchedTitle
                    );

                    if (exactMatches.length === 1) {
                        // Found exactly one product with exact title match - auto-select it
                        showMessage('success', `Found exact title match: ${exactMatches[0].title}`);
                        handleSelectProduct(exactMatches[0]);
                        return;
                    } else if (exactMatches.length > 1) {
                        // Multiple exact matches (unlikely but possible) - show only exact matches
                        products = exactMatches;
                        showMessage('success', `Found ${exactMatches.length} products with exact title match`);
                    } else {
                        // No exact match - show all results with info message
                        showMessage('info', `No exact title match. Found ${products.length} similar products. Please select one.`);
                    }
                }

                setSearchResults(products);

                if (products.length === 0) {
                    showMessage('error', 'No products found with that title');
                } else if (products.length === 1) {
                    // Only one result - auto-select it
                    showMessage('success', 'Found 1 product');
                    handleSelectProduct(products[0]);
                }
            } else {
                showMessage('error', result.error || 'Failed to search products');
                setSearchResults([]);
            }
        } catch (error) {
            showMessage('error', `Error: ${error.message}`);
            setSearchResults([]);
        } finally {
            setLoading(false);
        }
    };

    const handleSelectProduct = (product) => {
        setSelectedProduct(product);
        setNewDescription('');
        setSearchResults([]);
    };

    const handleUpdateDescription = async () => {
        if (!selectedProduct) {
            showMessage('error', 'Please select a product first');
            return;
        }

        // Check if product already has a description
        const existingDesc = selectedProduct.description ? selectedProduct.description.trim() : '';
        if (existingDesc) {
            showMessage('error', 'This product already has a description. Update is only allowed for products with no description.');
            return;
        }

        if (!newDescription.trim()) {
            showMessage('error', 'Please enter a description');
            return;
        }

        setLoading(true);
        try {
            const result = await api.updateDescription(
                selectedProduct.productId,
                newDescription.trim()
            );

            if (result.success) {
                showMessage('success', 'Description updated successfully!');
                // Update the selected product with new description
                setSelectedProduct({ ...selectedProduct, description: newDescription.trim() });
            } else {
                showMessage('error', result.error || 'Failed to update description');
            }
        } catch (error) {
            showMessage('error', `Error: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleReset = () => {
        setSearchTitle('');
        setSearchResults([]);
        setSelectedProduct(null);
        setNewDescription('');
        setMessage({ type: '', text: '' });
    };

    const hasDescription = selectedProduct && selectedProduct.description && selectedProduct.description.trim();

    return (
        <div>
            <h2 style={{ marginBottom: '1.5rem', color: 'var(--primary)' }}>
                <FaFileAlt style={{ marginRight: '0.5rem' }} />
                Update Description by Product Title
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
                <BulkDescriptionUpdateByTitle />
            ) : (
                <>
                    {/* Info Banner */}
                    <div className="alert alert-info" style={{ marginBottom: '1.5rem' }}>
                        <span>ℹ️</span>
                        <span>Only products with <strong>no existing description</strong> will be updated. Products that already have a description will be blocked.</span>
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
                                Search Product by Title
                            </h3>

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

                            {/* Search Results */}
                            {searchResults.length > 0 && (
                                <div>
                                    <h4 style={{ marginBottom: '1rem', fontSize: '1rem', color: 'var(--text-secondary)' }}>
                                        Select a product to update its description:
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
                                                                <strong>Description:</strong>{' '}
                                                                {product.description && product.description.trim()
                                                                    ? <span style={{ color: '#ffd43b' }}>✓ Has description (will be skipped)</span>
                                                                    : <span style={{ color: 'var(--success)' }}>✗ No description (can update)</span>
                                                                }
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
                        </div>
                    )}

                    {/* Update Description Section */}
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

                            {/* Show existing description status */}
                            <div className="section" style={{ marginBottom: '1.5rem' }}>
                                <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem' }}>
                                    <FaFileAlt style={{ marginRight: '0.5rem' }} />
                                    Current Description Status
                                </h3>

                                {hasDescription ? (
                                    <div style={{
                                        padding: '1rem',
                                        backgroundColor: 'rgba(255, 212, 59, 0.1)',
                                        border: '2px solid #ffd43b',
                                        borderRadius: '8px',
                                    }}>
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.5rem',
                                            marginBottom: '0.75rem',
                                            color: '#ffd43b',
                                            fontWeight: '700',
                                            fontSize: '1rem'
                                        }}>
                                            <FaBan /> This product already has a description
                                        </div>
                                        <div style={{
                                            padding: '0.75rem',
                                            backgroundColor: 'var(--bg-secondary)',
                                            borderRadius: '6px',
                                            fontSize: '0.9rem',
                                            color: 'var(--text-secondary)',
                                            maxHeight: '150px',
                                            overflowY: 'auto',
                                            lineHeight: '1.5'
                                        }}>
                                            {selectedProduct.description}
                                        </div>
                                        <p style={{
                                            marginTop: '0.75rem',
                                            fontSize: '0.85rem',
                                            color: 'var(--text-secondary)',
                                            fontStyle: 'italic'
                                        }}>
                                            Update is blocked because this product already has a description.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        <div style={{
                                            padding: '1rem',
                                            backgroundColor: 'rgba(81, 207, 102, 0.1)',
                                            border: '2px solid var(--success)',
                                            borderRadius: '8px',
                                            marginBottom: '1.5rem'
                                        }}>
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.5rem',
                                                color: 'var(--success)',
                                                fontWeight: '700',
                                                fontSize: '1rem'
                                            }}>
                                                <FaCheck /> No description — ready to update!
                                            </div>
                                        </div>

                                        <div style={{ marginBottom: '1.5rem' }}>
                                            <label className="label">New Description:</label>
                                            <textarea
                                                className="input"
                                                placeholder="Enter product description..."
                                                value={newDescription}
                                                onChange={(e) => setNewDescription(e.target.value)}
                                                disabled={loading}
                                                rows={5}
                                                style={{
                                                    resize: 'vertical',
                                                    minHeight: '100px',
                                                    lineHeight: '1.5'
                                                }}
                                            />
                                        </div>

                                        <button
                                            className="btn btn-primary"
                                            onClick={handleUpdateDescription}
                                            disabled={loading || !newDescription.trim()}
                                            style={{ width: '100%' }}
                                        >
                                            {loading ? 'Updating...' : 'Update Description'}
                                        </button>
                                    </>
                                )}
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
                                How to Update Descriptions
                            </h3>
                            <p style={{ color: 'var(--text-tertiary)', lineHeight: '1.6' }}>
                                1. Enter a product title or partial title in the search box<br />
                                2. Select a product from the search results<br />
                                3. If the product has NO description, enter the new description<br />
                                4. Click "Update Description" to save changes<br />
                                <br />
                                <strong>Note:</strong> Products that already have a description will be blocked from updating.
                            </p>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export default DescriptionUpdateByTitle;
