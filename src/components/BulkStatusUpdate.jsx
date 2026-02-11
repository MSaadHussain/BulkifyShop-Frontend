import React, { useState, useRef, useEffect } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { FaUpload, FaFileAlt, FaCheckCircle, FaTimesCircle, FaDownload, FaSpinner } from 'react-icons/fa';
import { api } from '../services/api';

function BulkStatusUpdate() {
    const [lookupMode, setLookupMode] = useState('barcode'); // 'barcode' or 'title'
    const [targetStatus, setTargetStatus] = useState('draft'); // 'draft' or 'active'
    const [file, setFile] = useState(null);
    const [data, setData] = useState([]);
    const [processing, setProcessing] = useState(false);
    const [results, setResults] = useState([]);
    const [progress, setProgress] = useState(0);
    const [currentItem, setCurrentItem] = useState(null);
    const [logs, setLogs] = useState([]);
    const logsEndRef = useRef(null);

    const scrollToBottom = () => {
        logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [logs]);

    const addLog = (message, type = 'info') => {
        const timestamp = new Date().toLocaleTimeString();
        setLogs(prev => [...prev, { timestamp, message, type }]);
    };

    const handleFileSelect = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            setFile(selectedFile);
            setResults([]);
            setProgress(0);
            setLogs([]);
            parseFile(selectedFile);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile) {
            setFile(droppedFile);
            setResults([]);
            setProgress(0);
            setLogs([]);
            parseFile(droppedFile);
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const parseFile = (file) => {
        const fileExtension = file.name.split('.').pop().toLowerCase();

        if (fileExtension === 'csv') {
            Papa.parse(file, {
                header: true,
                skipEmptyLines: true,
                complete: (results) => {
                    setData(results.data);
                },
                error: (error) => {
                    console.error('CSV parsing error:', error);
                    alert('Failed to parse CSV file');
                }
            });
        } else if (fileExtension === 'xlsx' || fileExtension === 'xls') {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const workbook = XLSX.read(e.target.result, { type: 'binary' });
                    const sheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[sheetName];
                    const jsonData = XLSX.utils.sheet_to_json(worksheet);
                    setData(jsonData);
                } catch (error) {
                    console.error('Excel parsing error:', error);
                    alert('Failed to parse Excel file');
                }
            };
            reader.readAsBinaryString(file);
        } else {
            alert('Please select a CSV or Excel file');
        }
    };

    const getIdentifier = (row) => {
        if (lookupMode === 'barcode') {
            return row.barcode || row.Barcode || row.BARCODE || '';
        } else {
            return row.title || row.Title || row.TITLE || '';
        }
    };

    const handleProcess = async () => {
        if (data.length === 0) {
            alert('No data to process');
            return;
        }

        setProcessing(true);
        setResults([]);
        setProgress(0);
        setLogs([]);
        setCurrentItem(null);

        const processedResults = [];
        const total = data.length;
        const statusLabel = targetStatus === 'draft' ? 'DRAFT' : 'ACTIVE';

        addLog(`🚀 Starting bulk status update → ${statusLabel} for ${total} products (lookup by ${lookupMode})`, 'info');

        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            const identifier = getIdentifier(row);

            setCurrentItem({ identifier, index: i + 1, total });
            addLog(`[${i + 1}/${total}] Processing: ${identifier}`, 'info');

            if (!identifier) {
                addLog(`❌ Skipping row ${i + 1}: Missing ${lookupMode}`, 'error');
                processedResults.push({
                    identifier: 'N/A',
                    lookupMode,
                    success: false,
                    error: `Missing ${lookupMode}`
                });
                setProgress(Math.round(((i + 1) / total) * 100));
                continue;
            }

            try {
                let productId = null;
                let productTitle = identifier;

                if (lookupMode === 'barcode') {
                    // Lookup by barcode
                    addLog(`🔍 Looking up barcode: ${identifier}`, 'info');
                    const productData = await api.lookupProduct(identifier.toString().trim());

                    if (!productData.success) {
                        addLog(`❌ Product not found for barcode: ${identifier}`, 'error');
                        processedResults.push({
                            identifier,
                            lookupMode,
                            success: false,
                            error: 'Product not found'
                        });
                        setProgress(Math.round(((i + 1) / total) * 100));
                        continue;
                    }

                    productId = productData.data.productId;
                    productTitle = productData.data.title;
                    addLog(`✓ Found: ${productTitle}`, 'info');

                } else {
                    // Lookup by title
                    addLog(`🔍 Searching for title: ${identifier}`, 'info');
                    const searchResult = await api.lookupProductByTitle(identifier.trim());

                    if (!searchResult.success) {
                        addLog(`❌ Product not found for title: ${identifier}`, 'error');
                        processedResults.push({
                            identifier,
                            lookupMode,
                            success: false,
                            error: 'Product not found'
                        });
                        setProgress(Math.round(((i + 1) / total) * 100));
                        continue;
                    }

                    const products = searchResult.data;
                    const exactMatches = products.filter(p => p.title === identifier.trim());

                    if (exactMatches.length === 0) {
                        addLog(`❌ No exact title match for: ${identifier}`, 'error');
                        processedResults.push({
                            identifier,
                            lookupMode,
                            success: false,
                            error: `No exact match (${products.length} similar found)`
                        });
                        setProgress(Math.round(((i + 1) / total) * 100));
                        continue;
                    } else if (exactMatches.length > 1) {
                        addLog(`❌ Multiple exact matches for: ${identifier} (${exactMatches.length} duplicates)`, 'error');
                        processedResults.push({
                            identifier,
                            lookupMode,
                            success: false,
                            error: `Multiple products with same title (${exactMatches.length})`
                        });
                        setProgress(Math.round(((i + 1) / total) * 100));
                        continue;
                    }

                    productId = exactMatches[0].productId;
                    productTitle = exactMatches[0].title;
                    addLog(`✓ Found exact match: ${productTitle}`, 'info');
                }

                // Update status
                addLog(`⚙️ Setting ${productTitle} → ${statusLabel}`, 'info');
                const result = await api.updateStatus(productId, targetStatus);

                if (result.success) {
                    addLog(`✅ ${productTitle} → ${statusLabel}`, 'success');
                    processedResults.push({
                        identifier,
                        title: productTitle,
                        lookupMode,
                        success: true,
                        error: null
                    });
                } else {
                    const errorMsg = typeof result.error === 'object'
                        ? JSON.stringify(result.error)
                        : (result.error || 'Update failed');
                    addLog(`❌ Failed: ${productTitle} - ${errorMsg}`, 'error');
                    processedResults.push({
                        identifier,
                        title: productTitle,
                        lookupMode,
                        success: false,
                        error: errorMsg
                    });
                }

            } catch (error) {
                addLog(`❌ Error processing ${identifier}: ${error.message}`, 'error');
                processedResults.push({
                    identifier,
                    lookupMode,
                    success: false,
                    error: error.message
                });
            }

            setProgress(Math.round(((i + 1) / total) * 100));
            setResults([...processedResults]);
        }

        setCurrentItem(null);
        const successCount = processedResults.filter(r => r.success).length;
        addLog(`🎉 Bulk status update completed! ${successCount}/${total} set to ${statusLabel}`, 'success');
        setResults(processedResults);
        setProcessing(false);
    };

    const downloadTemplate = () => {
        const col = lookupMode === 'barcode' ? 'barcode' : 'title';
        const example = lookupMode === 'barcode'
            ? `${col}\n123456789012\n234567890123`
            : `${col}\n"Example Product Title"\n"Another Product"`;
        const blob = new Blob([example], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `status_update_by_${lookupMode}_template.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const downloadFailedProducts = () => {
        const failedProducts = results.filter(r => !r.success);
        if (failedProducts.length === 0) {
            alert('No failed products to download');
            return;
        }

        const col = lookupMode === 'barcode' ? 'barcode' : 'title';
        let csvContent = `${col},error_reason\n`;
        failedProducts.forEach(product => {
            const id = (product.identifier || 'N/A').toString().replace(/"/g, '""');
            const error = (product.error || 'Unknown error').replace(/"/g, '""');
            csvContent += `"${id}","${error}"\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `failed_status_updates_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    return (
        <div>
            {/* Lookup Mode Selector */}
            <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', fontSize: '0.95rem' }}>
                    Lookup Products By:
                </label>
                <div style={{ display: 'flex', gap: '0', borderRadius: '10px', overflow: 'hidden', border: '2px solid var(--border)' }}>
                    <button
                        onClick={() => { setLookupMode('barcode'); setFile(null); setData([]); setResults([]); setLogs([]); }}
                        disabled={processing}
                        style={{
                            flex: 1,
                            padding: '0.75rem 1rem',
                            background: lookupMode === 'barcode' ? 'var(--primary)' : 'var(--surface)',
                            color: lookupMode === 'barcode' ? '#fff' : 'var(--text-secondary)',
                            border: 'none',
                            fontWeight: lookupMode === 'barcode' ? '700' : '500',
                            fontSize: '0.95rem',
                            cursor: processing ? 'not-allowed' : 'pointer',
                            transition: 'all 0.3s ease'
                        }}
                    >
                        🔢 By Barcode
                    </button>
                    <button
                        onClick={() => { setLookupMode('title'); setFile(null); setData([]); setResults([]); setLogs([]); }}
                        disabled={processing}
                        style={{
                            flex: 1,
                            padding: '0.75rem 1rem',
                            background: lookupMode === 'title' ? 'var(--primary)' : 'var(--surface)',
                            color: lookupMode === 'title' ? '#fff' : 'var(--text-secondary)',
                            border: 'none',
                            fontWeight: lookupMode === 'title' ? '700' : '500',
                            fontSize: '0.95rem',
                            cursor: processing ? 'not-allowed' : 'pointer',
                            transition: 'all 0.3s ease'
                        }}
                    >
                        📝 By Title
                    </button>
                </div>
            </div>

            {/* Target Status Selector */}
            <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', fontSize: '0.95rem' }}>
                    Set All Products To:
                </label>
                <div style={{ display: 'flex', gap: '0', borderRadius: '10px', overflow: 'hidden', border: '2px solid var(--border)' }}>
                    <button
                        onClick={() => setTargetStatus('draft')}
                        disabled={processing}
                        style={{
                            flex: 1,
                            padding: '0.75rem 1rem',
                            background: targetStatus === 'draft' ? '#ef4444' : 'var(--surface)',
                            color: targetStatus === 'draft' ? '#fff' : 'var(--text-secondary)',
                            border: 'none',
                            fontWeight: targetStatus === 'draft' ? '700' : '500',
                            fontSize: '0.95rem',
                            cursor: processing ? 'not-allowed' : 'pointer',
                            transition: 'all 0.3s ease'
                        }}
                    >
                        📋 Draft
                    </button>
                    <button
                        onClick={() => setTargetStatus('active')}
                        disabled={processing}
                        style={{
                            flex: 1,
                            padding: '0.75rem 1rem',
                            background: targetStatus === 'active' ? '#10b981' : 'var(--surface)',
                            color: targetStatus === 'active' ? '#fff' : 'var(--text-secondary)',
                            border: 'none',
                            fontWeight: targetStatus === 'active' ? '700' : '500',
                            fontSize: '0.95rem',
                            cursor: processing ? 'not-allowed' : 'pointer',
                            transition: 'all 0.3s ease'
                        }}
                    >
                        ✅ Active
                    </button>
                </div>
            </div>

            {/* File Format Info */}
            <div className="alert alert-info" style={{ marginBottom: '1.5rem' }}>
                <span>ℹ️</span>
                <div>
                    <strong>File Format:</strong>
                    <br />
                    Column A: <code>{lookupMode === 'barcode' ? 'barcode' : 'title'}</code> (required — {lookupMode === 'barcode' ? 'product barcode' : 'exact product title'})
                    <br />
                    <br />
                    All products in the file will be set to <strong style={{ color: targetStatus === 'draft' ? '#ef4444' : '#10b981' }}>{targetStatus.toUpperCase()}</strong>.
                    {lookupMode === 'title' && (
                        <>
                            <br />
                            <strong>Note:</strong> Titles must be exact matches. Duplicate titles will be skipped.
                        </>
                    )}
                </div>
            </div>

            <button
                className="btn btn-secondary"
                onClick={downloadTemplate}
                disabled={processing}
                style={{ marginBottom: '1.5rem' }}
            >
                <FaDownload style={{ marginRight: '0.5rem' }} />
                Download Template
            </button>

            <div
                className="file-upload"
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={() => document.getElementById('bulk-status-file-input').click()}
            >
                <FaUpload size={48} style={{ color: 'var(--primary)', marginBottom: '1rem' }} />
                <h3>Drop CSV or Excel file here or click to browse</h3>
                <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                    Supported formats: .csv, .xlsx, .xls
                </p>
                <input
                    id="bulk-status-file-input"
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                />
            </div>

            {file && (
                <div className="alert alert-info" style={{ marginTop: '1rem' }}>
                    <FaFileAlt />
                    <span>
                        <strong>{file.name}</strong> - {data.length} rows loaded
                    </span>
                </div>
            )}

            {data.length > 0 && (
                <>
                    <div className="table-container" style={{ marginTop: '1.5rem', maxHeight: '300px', overflow: 'auto' }}>
                        <table>
                            <thead>
                                <tr>
                                    <th>{lookupMode === 'barcode' ? 'Barcode' : 'Title'}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.slice(0, 10).map((row, idx) => (
                                    <tr key={idx}>
                                        <td>{getIdentifier(row) || '-'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {data.length > 10 && (
                            <p style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-secondary)' }}>
                                Showing first 10 of {data.length} rows
                            </p>
                        )}
                    </div>

                    <button
                        className="btn"
                        onClick={handleProcess}
                        disabled={processing}
                        style={{
                            width: '100%',
                            marginTop: '1.5rem',
                            background: targetStatus === 'draft' ? '#ef4444' : '#10b981',
                            borderColor: targetStatus === 'draft' ? '#ef4444' : '#10b981'
                        }}
                    >
                        {processing ? (
                            <>
                                <div className="spinner" style={{ width: '20px', height: '20px', margin: '0 auto' }}></div>
                                Processing...
                            </>
                        ) : (
                            <>
                                <FaUpload style={{ marginRight: '0.5rem' }} />
                                Set {data.length} Products to {targetStatus === 'draft' ? 'DRAFT' : 'ACTIVE'}
                            </>
                        )}
                    </button>
                </>
            )}

            {processing && (
                <div style={{ marginTop: '1.5rem' }}>
                    {currentItem && (
                        <div style={{
                            background: 'var(--pearl-gradient)',
                            padding: '1rem',
                            borderRadius: '12px',
                            border: `2px solid ${targetStatus === 'draft' ? '#ef4444' : '#10b981'}`,
                            marginBottom: '1rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '1rem'
                        }}>
                            <FaSpinner style={{ color: targetStatus === 'draft' ? '#ef4444' : '#10b981', animation: 'spin 1s linear infinite' }} size={24} />
                            <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: '700', fontSize: '1rem', marginBottom: '0.25rem' }}>
                                    Processing {currentItem.index} of {currentItem.total}
                                </div>
                                <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                                    {lookupMode === 'barcode' ? 'Barcode' : 'Title'}: <code>{currentItem.identifier}</code> → <strong>{targetStatus.toUpperCase()}</strong>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${progress}%`, background: targetStatus === 'draft' ? '#ef4444' : '#10b981' }}></div>
                    </div>
                    <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginTop: '0.5rem', fontWeight: '600' }}>
                        {progress}% Complete ({Math.round(progress * data.length / 100)} / {data.length})
                    </p>

                    {logs.length > 0 && (
                        <div style={{
                            marginTop: '1.5rem',
                            background: '#1a1a1a',
                            borderRadius: '12px',
                            padding: '1rem',
                            maxHeight: '300px',
                            overflowY: 'auto',
                            fontFamily: 'monospace',
                            fontSize: '0.85rem',
                            border: '1px solid var(--border)'
                        }}>
                            <div style={{
                                color: '#888',
                                marginBottom: '0.5rem',
                                fontWeight: '600',
                                position: 'sticky',
                                top: 0,
                                background: '#1a1a1a',
                                paddingBottom: '0.5rem',
                                borderBottom: '1px solid #333'
                            }}>
                                📋 Live Processing Logs
                            </div>
                            {logs.map((log, idx) => (
                                <div
                                    key={idx}
                                    style={{
                                        padding: '0.25rem 0',
                                        color: log.type === 'error' ? '#ff6b6b' :
                                            log.type === 'success' ? '#51cf66' : '#aaa',
                                        lineHeight: '1.6'
                                    }}
                                >
                                    <span style={{ color: '#666' }}>[{log.timestamp}]</span> {log.message}
                                </div>
                            ))}
                            <div ref={logsEndRef} />
                        </div>
                    )}
                </div>
            )}

            {results.length > 0 && !processing && (
                <div style={{ marginTop: '2rem' }}>
                    <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                        <div className="alert alert-success" style={{ flex: 1, minWidth: '150px' }}>
                            <FaCheckCircle />
                            <span><strong>{successCount}</strong> successful</span>
                        </div>
                        <div className="alert alert-error" style={{ flex: 1, minWidth: '150px' }}>
                            <FaTimesCircle />
                            <span><strong>{failCount}</strong> failed</span>
                        </div>
                    </div>

                    {failCount > 0 && (
                        <button
                            className="btn btn-secondary"
                            onClick={downloadFailedProducts}
                            style={{ marginBottom: '1rem', width: '100%' }}
                        >
                            <FaDownload style={{ marginRight: '0.5rem' }} />
                            Download Failed Products ({failCount} items)
                        </button>
                    )}

                    <div className="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Status</th>
                                    <th>{lookupMode === 'barcode' ? 'Barcode' : 'Title (Lookup)'}</th>
                                    <th>Product Title</th>
                                    <th>Details</th>
                                </tr>
                            </thead>
                            <tbody>
                                {results.map((result, idx) => (
                                    <tr key={idx}>
                                        <td>
                                            {result.success ? (
                                                <FaCheckCircle style={{ color: 'var(--success)' }} />
                                            ) : (
                                                <FaTimesCircle style={{ color: 'var(--error)' }} />
                                            )}
                                        </td>
                                        <td>{result.identifier || '-'}</td>
                                        <td>{result.title || '-'}</td>
                                        <td style={{
                                            fontSize: '0.85rem',
                                            color: result.success ? 'var(--success)' : 'var(--error)'
                                        }}>
                                            {result.success ? `Set to ${targetStatus}` : result.error || 'Failed'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}

export default BulkStatusUpdate;
