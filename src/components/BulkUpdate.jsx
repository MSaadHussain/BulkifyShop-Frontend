import React, { useState, useRef, useEffect } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { FaUpload, FaFileAlt, FaCheckCircle, FaTimesCircle, FaDownload, FaSpinner } from 'react-icons/fa';
import { api } from '../services/api';
import Currency from './Currency';

function BulkUpdate({ operation }) {
    const [file, setFile] = useState(null);
    const [data, setData] = useState([]);
    const [processing, setProcessing] = useState(false);
    const [results, setResults] = useState([]);
    const [progress, setProgress] = useState(0);
    const [currentProduct, setCurrentProduct] = useState(null);
    const [logs, setLogs] = useState([]);
    const logsEndRef = useRef(null);

    const scrollToBottom = () => {
        logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [logs]);

    const getColumnName = () => {
        switch (operation) {
            case 'price': return 'price';
            case 'image': return 'image_url';
            case 'title': return 'title';
            case 'stock': return 'stock';
            case 'status': return 'status';
            case 'description': return 'description';
            case 'category': return 'category';
            default: return 'value';
        }
    };

    const handleFileSelect = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            setFile(selectedFile);
            parseFile(selectedFile);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();

        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile) {
            setFile(droppedFile);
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

    const pollIntervalRef = useRef(null);

    const applyJobState = (job) => {
        setResults(job.results);
        setLogs(job.logs);
        setProgress(job.total > 0 ? Math.round((job.processed / job.total) * 100) : 0);
        setCurrentProduct({
            batchIndex: job.currentBatch,
            totalBatches: job.totalBatches,
            processedCount: job.processed,
            total: job.total
        });
    };

    const pollJob = (jobId) => {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

        pollIntervalRef.current = setInterval(async () => {
            try {
                const response = await api.getJob(jobId);
                if (!response.success) return;

                applyJobState(response.job);

                if (response.job.status !== 'running') {
                    clearInterval(pollIntervalRef.current);
                    pollIntervalRef.current = null;
                    setCurrentProduct(null);
                    setProcessing(false);
                }
            } catch {
                // transient poll failure - try again on next tick
            }
        }, 1500);
    };

    // Resume an already-running job on mount (e.g. after closing/reopening the app)
    useEffect(() => {
        (async () => {
            try {
                const response = await api.getActiveJob();
                if (response.success && response.job && response.job.operation === operation) {
                    setProcessing(true);
                    applyJobState(response.job);
                    pollJob(response.job.id);
                }
            } catch {
                // ignore - just show the normal upload screen
            }
        })();

        return () => {
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [operation]);

    const handleProcess = async () => {
        if (data.length === 0) {
            alert('No data to process');
            return;
        }

        setProcessing(true);
        setResults([]);
        setProgress(0);
        setLogs([]);
        setCurrentProduct(null);

        const columnName = getColumnName();

        const rows = data.map(row => ({
            barcode: row.barcode || row.Barcode,
            value: row[columnName] || row[columnName.charAt(0).toUpperCase() + columnName.slice(1)]
        }));

        try {
            const response = await api.startBulkJob(operation, rows);
            if (!response.success) {
                alert(response.error || 'Could not start the job');
                setProcessing(false);
                return;
            }
            pollJob(response.jobId);
        } catch (err) {
            const errorMsg = err.response?.data?.error || 'Failed to start bulk job';
            alert(errorMsg);
            setProcessing(false);
        }
    };

    const downloadTemplate = () => {
        const columnName = getColumnName();
        const csvContent = `barcode,${columnName}\n123456789012,example_value\n234567890123,example_value`;
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${operation}_template.csv`;
        a.click();
    };

    const downloadFailedProducts = () => {
        const failedProducts = results.filter(r => !r.success);

        if (failedProducts.length === 0) {
            alert('No failed products to download');
            return;
        }

        const columnName = getColumnName();
        let csvContent = `barcode,${columnName},error_reason\n`;

        failedProducts.forEach(product => {
            const barcode = product.barcode || 'N/A';
            const value = product.value || 'N/A';
            const error = (product.error || 'Unknown error').replace(/"/g, '""'); // Escape quotes
            csvContent += `${barcode},${value},"${error}"\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `failed_products_${operation}_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const successCount = results.filter(r => r.success && !r.skipped).length;
    const skippedCount = results.filter(r => r.skipped).length;
    const failCount = results.filter(r => !r.success).length;
    const columnName = getColumnName();

    return (
        <div>
            <div className="alert alert-info" style={{ marginBottom: '2rem' }}>
                <span>ℹ️</span>
                <div>
                    <strong>File Format:</strong>
                    <br />
                    Column A: <code>barcode</code> (required)
                    <br />
                    Column B: <code>{columnName}</code> (required)
                </div>
            </div>

            <button
                className="btn btn-secondary"
                onClick={downloadTemplate}
                style={{ marginBottom: '1.5rem' }}
            >
                <FaDownload style={{ marginRight: '0.5rem' }} />
                Download Template
            </button>

            <div
                className="file-upload"
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={() => document.getElementById('file-input').click()}
            >
                <FaUpload size={48} style={{ color: 'var(--primary)', marginBottom: '1rem' }} />
                <h3>Drop CSV or Excel file here or click to browse</h3>
                <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                    Supported formats: .csv, .xlsx, .xls
                </p>
                <input
                    id="file-input"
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
                                    <th>Barcode</th>
                                    <th>{columnName.charAt(0).toUpperCase() + columnName.slice(1).replace('_', ' ')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.slice(0, 10).map((row, idx) => (
                                    <tr key={idx}>
                                        <td>{row.barcode || row.Barcode || '-'}</td>
                                        <td>{row[columnName] || row[columnName.charAt(0).toUpperCase() + columnName.slice(1)] || '-'}</td>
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
                        style={{ width: '100%', marginTop: '1.5rem' }}
                    >
                        {processing ? (
                            <>
                                <div className="spinner" style={{ width: '20px', height: '20px', margin: '0 auto' }}></div>
                                Processing...
                            </>
                        ) : (
                            <>
                                <FaUpload style={{ marginRight: '0.5rem' }} />
                                Process {data.length} Products
                            </>
                        )}
                    </button>
                </>
            )}

            {processing && (
                <div style={{ marginTop: '1.5rem' }}>
                    {/* Current Product Indicator */}
                    {currentProduct && (
                        <div style={{
                            background: 'var(--pearl-gradient)',
                            padding: '1rem',
                            borderRadius: '12px',
                            border: '2px solid var(--primary)',
                            marginBottom: '1rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '1rem'
                        }}>
                            <FaSpinner style={{ color: 'var(--primary)', animation: 'spin 1s linear infinite' }} size={24} />
                            <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: '700', fontSize: '1rem', marginBottom: '0.25rem' }}>
                                    Processing batch {currentProduct.batchIndex} of {currentProduct.totalBatches}
                                </div>
                                <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                                    {currentProduct.processedCount} / {currentProduct.total} products processed
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Progress Bar */}
                    <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${progress}%` }}></div>
                    </div>
                    <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginTop: '0.5rem', fontWeight: '600' }}>
                        {progress}% Complete ({Math.round(progress * data.length / 100)} / {data.length})
                    </p>

                    {/* Live Logs */}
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
                                    <span style={{ color: '#666' }}>[{new Date(log.timestamp).toLocaleTimeString()}]</span> {log.message}
                                </div>
                            ))}
                            <div ref={logsEndRef} />
                        </div>
                    )}
                </div>
            )}

            {results.length > 0 && (
                <div style={{ marginTop: '2rem' }}>
                    <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                        <div className="alert alert-success" style={{ flex: 1, minWidth: '150px' }}>
                            <FaCheckCircle />
                            <span><strong>{successCount}</strong> successful</span>
                        </div>
                        {skippedCount > 0 && (
                            <div className="alert alert-info" style={{ flex: 1, minWidth: '150px', background: 'var(--pearl-gradient)', borderColor: 'var(--warning)' }}>
                                <span style={{ fontSize: '1.2rem' }}>⏭️</span>
                                <span><strong>{skippedCount}</strong> skipped</span>
                            </div>
                        )}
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
                                    <th>Barcode</th>
                                    <th>Title</th>
                                    {operation === 'price' && <th>Old Price</th>}
                                    {operation === 'price' ? <th>New Price</th> : <th>Value</th>}
                                    <th>Details</th>
                                </tr>
                            </thead>
                            <tbody>
                                {results.map((result, idx) => (
                                    <tr key={idx}>
                                        <td>
                                            {result.skipped ? (
                                                <span style={{ color: 'var(--warning)', fontSize: '1.2rem' }} title="Skipped">⏭️</span>
                                            ) : result.success ? (
                                                <FaCheckCircle style={{ color: 'var(--success)' }} />
                                            ) : (
                                                <FaTimesCircle style={{ color: 'var(--error)' }} />
                                            )}
                                        </td>
                                        <td>{result.barcode}</td>
                                        <td>{result.title || '-'}</td>
                                        {operation === 'price' && (
                                            <td style={{ fontWeight: '600' }}>
                                                {result.oldPrice !== null && result.oldPrice !== undefined
                                                    ? <Currency amount={result.oldPrice} />
                                                    : '-'}
                                            </td>
                                        )}
                                        <td style={{ fontWeight: '600', color: result.skipped ? 'var(--warning)' : 'inherit' }}>
                                            {operation === 'price' && result.value && !isNaN(result.value)
                                                ? <Currency amount={result.value} />
                                                : result.value || '-'}
                                        </td>
                                        <td style={{ fontSize: '0.85rem', color: result.skipped ? 'var(--warning)' : 'var(--text-secondary)' }}>
                                            {result.error || (result.skipped ? 'Skipped' : 'Success')}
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

export default BulkUpdate;
