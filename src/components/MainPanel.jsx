import React, { useState } from 'react';
import { FaDollarSign, FaImage, FaEdit, FaBox, FaBoxOpen, FaBarcode, FaSearch, FaToggleOn, FaToggleOff, FaFileAlt, FaTags, FaTrash, FaPlusSquare } from 'react-icons/fa';
import { api } from '../services/api';
import Currency from './Currency';


function MainPanel({ onSelectOperation }) {
    const [barcode, setBarcode] = useState('');
    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [updating, setUpdating] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    // Update values
    const [newPrice, setNewPrice] = useState('');
    const [newTitle, setNewTitle] = useState('');
    const [newDescription, setNewDescription] = useState('');
    const [newCategory, setNewCategory] = useState('');
    const [newImage, setNewImage] = useState('');
    const [stockAdjust, setStockAdjust] = useState('');

    const operations = [
        {
            id: 'price',
            title: 'Update Price',
            icon: FaDollarSign,
            description: 'Update product prices individually or in bulk',
            color: '#10b981'
        },
        {
            id: 'image',
            title: 'Update Image',
            icon: FaImage,
            description: 'Add or update product images',
            color: '#6366f1'
        },
        {
            id: 'title',
            title: 'Update Title',
            icon: FaEdit,
            description: 'Edit product titles and descriptions',
            color: '#f59e0b'
        },
        {
            id: 'stock',
            title: 'Update Stock',
            icon: FaBox,
            description: 'Adjust inventory levels',
            color: '#ef4444'
        },
        {
            id: 'barcode',
            title: 'Update Barcode',
            icon: FaBarcode,
            description: 'Update product barcodes by searching title',
            color: '#14b8a6'
        },
        {
            id: 'substitution',
            title: 'Order Substitution',
            icon: FaBoxOpen,
            description: 'Substitute items in open orders',
            color: '#f59e0b'
        },
        {
            id: 'status',
            title: 'Update Status',
            icon: FaToggleOn,
            description: 'Activate or draft products in bulk',
            color: '#8b5cf6'
        },
        {
            id: 'description',
            title: 'Update Description',
            icon: FaFileAlt,
            description: 'Edit product descriptions',
            color: '#06b6d4'
        },
        {
            id: 'descByTitle',
            title: 'Desc by Title',
            icon: FaFileAlt,
            description: 'Add descriptions to products (only if missing) via title search',
            color: '#a78bfa'
        },
        {
            id: 'category',
            title: 'Update Category',
            icon: FaTags,
            description: 'Change product categories/types',
            color: '#ec4899'
        },
        {
            id: 'deleteByBarcode',
            title: 'Delete by Barcode',
            icon: FaTrash,
            description: 'Bulk delete products using barcode list',
            color: '#dc2626'
        },
        {
            id: 'createWithImages',
            title: 'Create Products',
            icon: FaPlusSquare,
            description: 'Upload a CSV, search Google Images per title, paste the URL, then create the products in Shopify',
            color: '#0ea5e9'
        }
    ];


    const showMessage = (type, text) => {
        setMessage({ type, text });
        setTimeout(() => setMessage({ type: '', text: '' }), 4000);
    };

    const handleLookup = async () => {
        if (!barcode.trim()) {
            showMessage('error', 'Please enter a barcode');
            return;
        }

        setLoading(true);
        setMessage({ type: '', text: '' });
        setProduct(null);

        try {
            const result = await api.lookupProduct(barcode.trim());

            if (result.success) {
                setProduct(result.data);
                setNewPrice(result.data.price);
                setNewTitle(result.data.title);
                setNewDescription(result.data.description || '');
                setNewCategory(result.data.productType || '');
                setNewImage('');
                setStockAdjust('');
                showMessage('success', 'Product found!');
            } else {
                showMessage('error', result.error || 'Product not found');
            }
        } catch (err) {
            showMessage('error', err.response?.data?.error || 'Failed to lookup product');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdate = async (operation, value) => {
        if (!value && operation !== 'stock' && operation !== 'status') {
            showMessage('error', 'Please enter a value');
            return;
        }

        setUpdating(true);
        try {
            let result;

            switch (operation) {
                case 'price':
                    result = await api.updatePrice(product.variantId, value);
                    break;
                case 'image':
                    result = await api.uploadImage(product.productId, value);
                    break;
                case 'title':
                    result = await api.updateTitle(product.productId, value);
                    break;
                case 'description':
                    result = await api.updateDescription(product.productId, value);
                    break;
                case 'category':
                    result = await api.updateCategory(product.productId, value);
                    break;
                case 'status':
                    result = await api.updateStatus(product.productId, value);
                    break;
                case 'stock':
                    result = await api.adjustInventory(product.inventoryItemId, parseInt(value));
                    break;
                default:
                    throw new Error('Invalid operation');
            }

            if (result.success) {
                showMessage('success', result.message || 'Updated successfully!');
                // Refresh product data
                setTimeout(() => handleLookup(), 1000);
            } else {
                const errorMsg = typeof result.error === 'object'
                    ? JSON.stringify(result.error)
                    : (result.error || 'Update failed');
                showMessage('error', errorMsg);
            }
        } catch (err) {
            const errorMsg = err.response?.data?.error
                ? (typeof err.response.data.error === 'object'
                    ? JSON.stringify(err.response.data.error)
                    : err.response.data.error)
                : 'Failed to update';
            showMessage('error', errorMsg);
        } finally {
            setUpdating(false);
        }
    };

    return (
        <div>
            {/* Barcode Lookup Section */}
            <div style={{
                background: 'var(--pearl-gradient)',
                padding: '2rem',
                borderRadius: '16px',
                border: '1px solid var(--border)',
                marginBottom: '3rem'
            }}>
                <h3 style={{ fontSize: '1.3rem', fontWeight: '700', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <FaBarcode /> Quick Product Lookup
                </h3>

                {message.text && (
                    <div className={`alert alert-${message.type}`}>
                        <span>{message.type === 'success' ? '✓' : '⚠️'}</span>
                        {message.text}
                    </div>
                )}

                <div style={{ display: 'flex', gap: '1rem', marginBottom: product ? '2rem' : '0' }}>
                    <input
                        type="text"
                        className="input"
                        placeholder="Enter barcode to lookup product..."
                        value={barcode}
                        onChange={(e) => setBarcode(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleLookup()}
                        disabled={loading}
                        style={{ flex: 1 }}
                    />
                    <button
                        className="btn"
                        onClick={handleLookup}
                        disabled={loading || !barcode.trim()}
                        style={{ minWidth: '120px' }}
                    >
                        {loading ? (
                            <div className="spinner" style={{ width: '20px', height: '20px', margin: 0 }}></div>
                        ) : (
                            <>
                                <FaSearch style={{ marginRight: '0.5rem' }} />
                                Lookup
                            </>
                        )}
                    </button>
                </div>

                {/* Product Details & Quick Update */}
                {product && (
                    <div style={{
                        background: 'var(--surface)',
                        padding: '1.5rem',
                        borderRadius: '12px',
                        border: '1px solid var(--border)'
                    }}>
                        <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                            {product.imageUrl && (
                                <img src={product.imageUrl} alt={product.title} style={{
                                    width: '100px',
                                    height: '100px',
                                    borderRadius: '12px',
                                    objectFit: 'cover',
                                    border: '2px solid var(--border)'
                                }} />
                            )}
                            <div style={{ flex: 1, minWidth: '250px' }}>
                                <h4 style={{ fontSize: '1.2rem', fontWeight: '700', marginBottom: '0.5rem' }}>{product.title}</h4>
                                <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                                    <span><strong>Price:</strong> <Currency amount={product.price} /></span>
                                    <span><strong>Barcode:</strong> {product.barcode}</span>
                                    <span className={`status-badge status-${product.status.toLowerCase()}`}>{product.status}</span>
                                </div>
                            </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                            {/* Price Update */}
                            <div>
                                <label style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>
                                    <FaDollarSign style={{ marginRight: '0.25rem' }} /> PRICE
                                </label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input
                                        type="number"
                                        className="input"
                                        value={newPrice}
                                        onChange={(e) => setNewPrice(e.target.value)}
                                        step="0.01"
                                        disabled={updating}
                                        style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem' }}
                                    />
                                    <button
                                        className="btn btn-small"
                                        onClick={() => handleUpdate('price', newPrice)}
                                        disabled={updating || !newPrice}
                                    >
                                        Update
                                    </button>
                                </div>
                            </div>

                            {/* Title Update */}
                            <div>
                                <label style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>
                                    <FaEdit style={{ marginRight: '0.25rem' }} /> TITLE
                                </label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input
                                        type="text"
                                        className="input"
                                        value={newTitle}
                                        onChange={(e) => setNewTitle(e.target.value)}
                                        disabled={updating}
                                        style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem' }}
                                    />
                                    <button
                                        className="btn btn-small"
                                        onClick={() => handleUpdate('title', newTitle)}
                                        disabled={updating || !newTitle}
                                    >
                                        Update
                                    </button>
                                </div>
                            </div>

                            {/* Description Update */}
                            <div>
                                <label style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>
                                    <FaFileAlt style={{ marginRight: '0.25rem' }} /> DESCRIPTION
                                </label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <textarea
                                        className="input"
                                        value={newDescription}
                                        onChange={(e) => setNewDescription(e.target.value)}
                                        disabled={updating}
                                        rows={1}
                                        style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem', resize: 'vertical', minHeight: '38px' }}
                                    />
                                    <button
                                        className="btn btn-small"
                                        onClick={() => handleUpdate('description', newDescription)}
                                        disabled={updating || !newDescription}
                                    >
                                        Update
                                    </button>
                                </div>
                            </div>

                            {/* Category Update */}
                            <div>
                                <label style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>
                                    <FaTags style={{ marginRight: '0.25rem' }} /> CATEGORY
                                </label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input
                                        type="text"
                                        className="input"
                                        placeholder="Product Type"
                                        value={newCategory}
                                        onChange={(e) => setNewCategory(e.target.value)}
                                        disabled={updating}
                                        style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem' }}
                                    />
                                    <button
                                        className="btn btn-small"
                                        onClick={() => handleUpdate('category', newCategory)}
                                        disabled={updating || !newCategory}
                                    >
                                        Update
                                    </button>
                                </div>
                            </div>

                            {/* Image Update */}
                            <div>
                                <label style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>
                                    <FaImage style={{ marginRight: '0.25rem' }} /> IMAGE URL
                                </label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input
                                        type="url"
                                        className="input"
                                        placeholder="Image URL"
                                        value={newImage}
                                        onChange={(e) => setNewImage(e.target.value)}
                                        disabled={updating}
                                        style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem' }}
                                    />
                                    <button
                                        className="btn btn-small"
                                        onClick={() => handleUpdate('image', newImage)}
                                        disabled={updating || !newImage}
                                    >
                                        Update
                                    </button>
                                </div>
                            </div>

                            {/* Status Toggle */}
                            <div>
                                <label style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>
                                    {product.status === 'ACTIVE' ? <FaToggleOn style={{ marginRight: '0.25rem' }} /> : <FaToggleOff style={{ marginRight: '0.25rem' }} />} STATUS
                                </label>
                                <button
                                    className={`btn ${product.status === 'ACTIVE' ? 'btn-success' : 'btn-secondary'}`}
                                    onClick={() => handleUpdate('status', product.status === 'ACTIVE' ? 'draft' : 'active')}
                                    disabled={updating}
                                    style={{ width: '100%', padding: '0.5rem 0.75rem', fontSize: '0.9rem' }}
                                >
                                    {product.status === 'ACTIVE' ? (
                                        <>
                                            <FaToggleOn style={{ marginRight: '0.25rem' }} />
                                            Set to Draft
                                        </>
                                    ) : (
                                        <>
                                            <FaToggleOff style={{ marginRight: '0.25rem' }} />
                                            Activate
                                        </>
                                    )}
                                </button>
                            </div>

                            {/* Stock Update */}
                            <div>
                                <label style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>
                                    <FaBox style={{ marginRight: '0.25rem' }} /> STOCK ADJUST
                                </label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input
                                        type="number"
                                        className="input"
                                        placeholder="+/- amount"
                                        value={stockAdjust}
                                        onChange={(e) => setStockAdjust(e.target.value)}
                                        disabled={updating}
                                        style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem' }}
                                    />
                                    <button
                                        className="btn btn-small"
                                        onClick={() => handleUpdate('stock', stockAdjust)}
                                        disabled={updating || !stockAdjust}
                                    >
                                        Update
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Operation Cards */}
            <h2 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '1rem', textAlign: 'center' }}>
                Bulk Operations
            </h2>
            <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: '2rem' }}>
                Select an operation for single or bulk updates
            </p>

            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: '1.5rem'
            }}>
                {operations.map((op) => (
                    <div
                        key={op.id}
                        className="operation-card"
                        onClick={() => onSelectOperation(op.id)}
                        style={{
                            background: 'var(--pearl-gradient)',
                            borderRadius: '20px',
                            padding: '2rem',
                            cursor: 'pointer',
                            border: '2px solid var(--border-light)',
                            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                            textAlign: 'center'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = op.color;
                            e.currentTarget.style.transform = 'translateY(-8px)';
                            e.currentTarget.style.boxShadow = `0 12px 32px ${op.color}40`;
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = 'var(--border-light)';
                            e.currentTarget.style.transform = 'translateY(0)';
                            e.currentTarget.style.boxShadow = 'none';
                        }}
                    >
                        <op.icon size={48} style={{ color: op.color, marginBottom: '1rem' }} />
                        <h3 style={{ fontSize: '1.3rem', fontWeight: '700', marginBottom: '0.5rem' }}>
                            {op.title}
                        </h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                            {op.description}
                        </p>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default MainPanel;
