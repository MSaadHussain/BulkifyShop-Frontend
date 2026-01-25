import React, { useState } from 'react';
import { FaBox, FaDollarSign, FaImage, FaToggleOn, FaToggleOff } from 'react-icons/fa';
import { api } from '../services/api';
import Currency from './Currency';

function ProductCard({ product, onUpdate }) {
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    // Form states
    const [newPrice, setNewPrice] = useState(product.price || '');
    const [stockAdjust, setStockAdjust] = useState('');
    const [imageUrl, setImageUrl] = useState('');

    const showMessage = (type, text) => {
        setMessage({ type, text });
        setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    };

    const handleStatusToggle = async () => {
        setLoading(true);
        try {
            const newStatus = product.status === 'ACTIVE' ? 'draft' : 'active';
            const result = await api.updateStatus(product.productId, newStatus);

            if (result.success) {
                showMessage('success', result.message);
                onUpdate();
            } else {
                showMessage('error', result.error);
            }
        } catch (err) {
            showMessage('error', 'Failed to update status');
        } finally {
            setLoading(false);
        }
    };

    const handlePriceUpdate = async () => {
        if (!newPrice) return;

        setLoading(true);
        try {
            const result = await api.updatePrice(product.variantId, newPrice);

            if (result.success) {
                showMessage('success', result.message);
                onUpdate();
            } else {
                showMessage('error', result.error);
            }
        } catch (err) {
            showMessage('error', 'Failed to update price');
        } finally {
            setLoading(false);
        }
    };

    const handleStockAdjust = async () => {
        if (!stockAdjust) return;

        setLoading(true);
        try {
            const result = await api.adjustInventory(product.inventoryItemId, parseInt(stockAdjust));

            if (result.success) {
                showMessage('success', result.message);
                setStockAdjust('');
                onUpdate();
            } else {
                showMessage('error', result.error);
            }
        } catch (err) {
            showMessage('error', 'Failed to adjust inventory');
        } finally {
            setLoading(false);
        }
    };

    const handleImageUpload = async () => {
        if (!imageUrl) return;

        setLoading(true);
        try {
            const result = await api.uploadImage(product.productId, imageUrl);

            if (result.success) {
                showMessage('success', result.message);
                setImageUrl('');
                onUpdate();
            } else {
                showMessage('error', result.error);
            }
        } catch (err) {
            showMessage('error', 'Failed to upload image');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="product-card">
            {message.text && (
                <div className={`alert alert-${message.type}`}>
                    <span>{message.type === 'success' ? '✓' : '⚠️'}</span>
                    {message.text}
                </div>
            )}

            <div className="product-header">
                {product.imageUrl ? (
                    <img src={product.imageUrl} alt={product.title} className="product-image" />
                ) : (
                    <div className="product-image-placeholder">
                        <FaBox size={40} />
                    </div>
                )}

                <div className="product-info">
                    <h2 className="product-title">{product.title}</h2>
                    {product.description && (
                        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                            {product.description.substring(0, 150)}
                            {product.description.length > 150 ? '...' : ''}
                        </p>
                    )}

                    <div className="product-meta">
                        <div className="meta-item">
                            <span className="meta-label">Price</span>
                            <span className="meta-value"><Currency amount={product.price} /></span>
                        </div>
                        <div className="meta-item">
                            <span className="meta-label">Barcode</span>
                            <span className="meta-value">{product.barcode}</span>
                        </div>
                        <div className="meta-item">
                            <span className="meta-label">Status</span>
                            <span className={`status-badge status-${product.status.toLowerCase()}`}>
                                {product.status}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="actions">
                {/* Status Toggle */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                    <button
                        className={`btn ${product.status === 'ACTIVE' ? 'btn-success' : 'btn-secondary'}`}
                        onClick={handleStatusToggle}
                        disabled={loading}
                        style={{ width: '100%' }}
                    >
                        {product.status === 'ACTIVE' ? <FaToggleOn /> : <FaToggleOff />}
                        <span style={{ marginLeft: '0.5rem' }}>
                            {product.status === 'ACTIVE' ? 'Set to Draft' : 'Activate'}
                        </span>
                    </button>
                </div>

                {/* Price Update */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input
                            type="number"
                            className="input"
                            placeholder="New price"
                            value={newPrice}
                            onChange={(e) => setNewPrice(e.target.value)}
                            step="0.01"
                            disabled={loading}
                        />
                        <button
                            className="btn btn-secondary"
                            onClick={handlePriceUpdate}
                            disabled={loading || !newPrice}
                        >
                            <FaDollarSign />
                        </button>
                    </div>
                </div>

                {/* Stock Adjustment */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input
                            type="number"
                            className="input"
                            placeholder="Stock adjust (+/-)"
                            value={stockAdjust}
                            onChange={(e) => setStockAdjust(e.target.value)}
                            disabled={loading}
                        />
                        <button
                            className="btn btn-secondary"
                            onClick={handleStockAdjust}
                            disabled={loading || !stockAdjust}
                        >
                            <FaBox />
                        </button>
                    </div>
                </div>

                {/* Image Upload */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input
                            type="url"
                            className="input"
                            placeholder="Image URL"
                            value={imageUrl}
                            onChange={(e) => setImageUrl(e.target.value)}
                            disabled={loading}
                        />
                        <button
                            className="btn btn-secondary"
                            onClick={handleImageUpload}
                            disabled={loading || !imageUrl}
                        >
                            <FaImage />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ProductCard;
