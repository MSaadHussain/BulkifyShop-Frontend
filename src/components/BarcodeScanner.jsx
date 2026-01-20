import React, { useState } from 'react';
import { FaBarcode, FaCamera, FaSearch } from 'react-icons/fa';
import { api } from '../services/api';
import ProductCard from './ProductCard';

function BarcodeScanner() {
    const [barcode, setBarcode] = useState('');
    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [useCamera, setUseCamera] = useState(false);

    const handleLookup = async () => {
        if (!barcode.trim()) {
            setError('Please enter a barcode');
            return;
        }

        setLoading(true);
        setError('');
        setSuccess('');
        setProduct(null);

        try {
            const result = await api.lookupProduct(barcode.trim());

            if (result.success) {
                setProduct(result.data);
                setSuccess('Product found!');
            } else {
                setError(result.error || 'Product not found');
            }
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to lookup product');
        } finally {
            setLoading(false);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter') {
            handleLookup();
        }
    };

    const handleScan = (data) => {
        if (data) {
            setBarcode(data);
            setUseCamera(false);
            // Auto-lookup after scan
            setTimeout(() => handleLookup(), 100);
        }
    };

    const handleError = (err) => {
        console.error('Camera error:', err);
        setError('Camera access denied or not available');
        setUseCamera(false);
    };

    return (
        <div>
            <div className="form-group">
                <label>
                    <FaBarcode style={{ marginRight: '0.5rem' }} />
                    Barcode
                </label>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <input
                        type="text"
                        className="input"
                        placeholder="Enter or scan barcode..."
                        value={barcode}
                        onChange={(e) => setBarcode(e.target.value)}
                        onKeyPress={handleKeyPress}
                        disabled={loading}
                    />
                    <button
                        className="btn btn-secondary"
                        onClick={() => setUseCamera(!useCamera)}
                        disabled={loading}
                    >
                        <FaCamera />
                    </button>
                    <button
                        className="btn"
                        onClick={handleLookup}
                        disabled={loading || !barcode.trim()}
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
            </div>

            {useCamera && (
                <div className="camera-container" style={{
                    marginTop: '1rem',
                    borderRadius: '12px',
                    overflow: 'hidden',
                    border: '2px solid var(--border)'
                }}>
                    <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                        Camera scanning requires HTTPS or localhost.
                        <br />
                        For now, please use manual barcode entry.
                    </p>
                </div>
            )}

            {error && (
                <div className="alert alert-error">
                    <span>⚠️</span>
                    {error}
                </div>
            )}

            {success && (
                <div className="alert alert-success">
                    <span>✓</span>
                    {success}
                </div>
            )}

            {product && <ProductCard product={product} onUpdate={handleLookup} />}
        </div>
    );
}

export default BarcodeScanner;
