import React, { useState } from 'react';
import { FaDollarSign, FaImage, FaEdit, FaBox, FaSave, FaToggleOn, FaFileAlt, FaTags } from 'react-icons/fa';
import { api } from '../services/api';

function SingleUpdate({ operation }) {
    const [barcode, setBarcode] = useState('');
    const [value, setValue] = useState('');
    const [updating, setUpdating] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    const showMessage = (type, text) => {
        setMessage({ type, text });
        setTimeout(() => setMessage({ type: '', text: '' }), 4000);
    };

    const handleUpdate = async () => {
        if (!barcode.trim() || !value.trim()) {
            showMessage('error', 'Please enter both barcode and value');
            return;
        }

        setUpdating(true);
        try {
            // First lookup the product
            const productData = await api.lookupProduct(barcode.trim());

            if (!productData.success) {
                showMessage('error', 'Product not found');
                setUpdating(false);
                return;
            }

            const product = productData.data;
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
                showMessage('success', `${product.title} - ${result.message || 'Updated successfully!'}`);
                setBarcode('');
                setValue('');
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

    const getFieldConfig = () => {
        switch (operation) {
            case 'price':
                return {
                    icon: FaDollarSign,
                    label: 'Price',
                    placeholder: 'Enter price (e.g., 29.99)',
                    type: 'number',
                    step: '0.01'
                };
            case 'image':
                return {
                    icon: FaImage,
                    label: 'Image URL',
                    placeholder: 'Enter image URL',
                    type: 'url'
                };
            case 'title':
                return {
                    icon: FaEdit,
                    label: 'Title',
                    placeholder: 'Enter product title',
                    type: 'text'
                };
            case 'stock':
                return {
                    icon: FaBox,
                    label: 'Stock Adjustment',
                    placeholder: 'Enter adjustment (+/- number)',
                    type: 'number'
                };
            case 'description':
                return {
                    icon: FaFileAlt,
                    label: 'Description',
                    placeholder: 'Enter product description',
                    type: 'textarea'
                };
            case 'category':
                return {
                    icon: FaTags,
                    label: 'Category',
                    placeholder: 'Enter product category/type',
                    type: 'text'
                };
            case 'status':
                return {
                    icon: FaToggleOn,
                    label: 'Status',
                    placeholder: 'Select status',
                    type: 'select',
                    options: ['active', 'draft']
                };
            default:
                return {};
        }
    };

    const fieldConfig = getFieldConfig();

    return (
        <div>
            {message.text && (
                <div className={`alert alert-${message.type}`}>
                    <span>{message.type === 'success' ? '✓' : '⚠️'}</span>
                    {message.text}
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Barcode</label>
                    <input
                        type="text"
                        className="input"
                        placeholder="Enter barcode"
                        value={barcode}
                        onChange={(e) => setBarcode(e.target.value)}
                        disabled={updating}
                    />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>
                        <fieldConfig.icon style={{ marginRight: '0.5rem' }} />
                        {fieldConfig.label}
                    </label>
                    {operation === 'title' || operation === 'description' ? (
                        <textarea
                            className="input"
                            placeholder={fieldConfig.placeholder}
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            disabled={updating}
                            rows={operation === 'description' ? 3 : 1}
                            style={{ resize: 'vertical', minHeight: '46px' }}
                        />
                    ) : operation === 'status' ? (
                        <select
                            className="input"
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            disabled={updating}
                        >
                            <option value="">Select status</option>
                            <option value="active">Active</option>
                            <option value="draft">Draft</option>
                        </select>
                    ) : (
                        <input
                            type={fieldConfig.type}
                            className="input"
                            placeholder={fieldConfig.placeholder}
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            disabled={updating}
                            step={fieldConfig.step}
                        />
                    )}
                </div>
            </div>

            <button
                className="btn"
                onClick={handleUpdate}
                disabled={updating || !barcode.trim() || !value.trim()}
                style={{ width: '100%' }}
            >
                {updating ? (
                    <div className="spinner" style={{ width: '20px', height: '20px', margin: 0 }}></div>
                ) : (
                    <>
                        <FaSave style={{ marginRight: '0.5rem' }} />
                        Update Product
                    </>
                )}
            </button>
        </div>
    );
}

export default SingleUpdate;
