import React, { useState, useEffect } from 'react';
import SingleUpdate from './SingleUpdate';
import BulkUpdate from './BulkUpdate';
import BarcodeUpdateByTitle from './BarcodeUpdateByTitle';
import DescriptionUpdateByTitle from './DescriptionUpdateByTitle';
import StatusUpdate from './StatusUpdate';
import OrderSubstitution from './OrderSubstitution';
import BulkDeleteByBarcode from './BulkDeleteByBarcode';
import CreateProductsWithImages from './CreateProductsWithImages';
import { api } from '../services/api';

function UpdatePanel({ operation }) {
    const [mode, setMode] = useState('single'); // 'single' or 'bulk'

    // If a bulk job for this operation is already running server-side, land on the Bulk tab
    useEffect(() => {
        (async () => {
            try {
                const response = await api.getActiveJob();
                if (response.success && response.job && response.job.operation === operation) {
                    setMode('bulk');
                }
            } catch {
                // ignore - default tab stays as-is
            }
        })();
    }, [operation]);

    const operationTitles = {
        price: 'Update Price',
        image: 'Update Image',
        title: 'Update Title',
        stock: 'Update Stock',
        barcode: 'Update Barcode by Title',
        descByTitle: 'Update Description by Title',
        status: 'Update Status',
        substitution: 'Order Substitution',
        deleteByBarcode: 'Delete Products by Barcode'
    };

    // For barcode operation, show only the barcode update by title component
    if (operation === 'barcode') {
        return (
            <div>
                <BarcodeUpdateByTitle />
            </div>
        );
    }

    // For description by title operation, show the description update by title component
    if (operation === 'descByTitle') {
        return (
            <div>
                <DescriptionUpdateByTitle />
            </div>
        );
    }

    // For status operation, show the status update component with barcode/title toggle
    if (operation === 'status') {
        return (
            <div>
                <StatusUpdate />
            </div>
        );
    }

    // For order substitution, show special component
    if (operation === 'substitution') {
        return (
            <div>
                <OrderSubstitution />
            </div>
        );
    }

    // For bulk delete by barcode
    if (operation === 'deleteByBarcode') {
        return (
            <div>
                <BulkDeleteByBarcode />
            </div>
        );
    }

    // For creating new products with Google-Images-sourced photos
    if (operation === 'createWithImages') {
        return (
            <div>
                <CreateProductsWithImages />
            </div>
        );
    }

    return (
        <div>
            <h2 style={{ fontSize: '1.8rem', fontWeight: '700', marginBottom: '2rem', textAlign: 'center' }}>
                {operationTitles[operation]}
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
            <div style={{ animation: 'fadeIn 0.3s ease-out' }}>
                {mode === 'single' ? (
                    <SingleUpdate operation={operation} />
                ) : (
                    <BulkUpdate operation={operation} />
                )}
            </div>
        </div>
    );
}

export default UpdatePanel;
