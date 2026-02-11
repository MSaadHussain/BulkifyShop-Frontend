import React, { useState, useRef, useEffect } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { FaUpload, FaFileAlt, FaCheckCircle, FaTimesCircle, FaDownload, FaSpinner, FaBan } from 'react-icons/fa';
import { api } from '../services/api';

function BulkDescriptionUpdateByTitle() {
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

        addLog(`🚀 Starting bulk description update for ${total} products (only updating empty descriptions)`, 'info');

        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            const title = row.title || row.Title || row.TITLE;
            const description = row.description || row.Description || row.DESCRIPTION || row.desc || row.Desc || row.DESC;

            setCurrentItem({ title, description: description ? (description.substring(0, 60) + (description.length > 60 ? '...' : '')) : '', index: i + 1, total });
            addLog(`[${i + 1}/${total}] Processing: ${title}`, 'info');

            if (!title || !description) {
                addLog(`❌ Skipping row ${i + 1}: Missing title or description`, 'error');
                processedResults.push({
                    title: title || 'N/A',
                    description: description || 'N/A',
                    success: false,
                    skipped: false,
                    error: 'Missing title or description'
                });
                setProgress(Math.round(((i + 1) / total) * 100));
                continue;
            }

            try {
                // Search for product by title
                addLog(`🔍 Searching for: ${title}`, 'info');
                const searchResult = await api.lookupProductByTitle(title.trim());

                if (!searchResult.success) {
                    addLog(`❌ Product not found: ${title}`, 'error');
                    processedResults.push({
                        title,
                        description,
                        success: false,
                        skipped: false,
                        error: 'Product not found'
                    });
                    setProgress(Math.round(((i + 1) / total) * 100));
                    continue;
                }

                const products = searchResult.data;

                // Check for exact title match
                const exactMatches = products.filter(p => p.title === title.trim());

                if (exactMatches.length === 0) {
                    addLog(`❌ No exact title match for: ${title}`, 'error');
                    processedResults.push({
                        title,
                        description,
                        success: false,
                        skipped: false,
                        error: `No exact match found (${products.length} similar products)`
                    });
                } else if (exactMatches.length > 1) {
                    addLog(`❌ Multiple products with exact same title: ${title} (${exactMatches.length} duplicates)`, 'error');
                    processedResults.push({
                        title,
                        description,
                        success: false,
                        skipped: false,
                        error: `Multiple products with same title (${exactMatches.length} duplicates)`
                    });
                } else {
                    // Exactly one match - check if description already exists
                    const product = exactMatches[0];
                    const existingDesc = product.description ? product.description.trim() : '';

                    if (existingDesc) {
                        // Product already has a description - SKIP
                        addLog(`⏭️ SKIPPED: "${title}" already has a description (${existingDesc.length} chars)`, 'warning');
                        processedResults.push({
                            title,
                            description,
                            existingDescription: existingDesc.substring(0, 80) + (existingDesc.length > 80 ? '...' : ''),
                            success: false,
                            skipped: true,
                            error: 'Already has description - skipped'
                        });
                    } else {
                        // No description - update it
                        addLog(`✓ Found product with no description. Updating: ${title}`, 'info');

                        const updateResult = await api.updateDescription(product.productId, description.trim());

                        if (updateResult.success) {
                            addLog(`✅ Successfully updated description for: ${title}`, 'success');
                            processedResults.push({
                                title,
                                description: description.substring(0, 80) + (description.length > 80 ? '...' : ''),
                                success: true,
                                skipped: false,
                                error: null
                            });
                        } else {
                            addLog(`❌ Failed to update description: ${updateResult.error}`, 'error');
                            processedResults.push({
                                title,
                                description,
                                success: false,
                                skipped: false,
                                error: updateResult.error || 'Update failed'
                            });
                        }
                    }
                }
            } catch (error) {
                addLog(`❌ Error processing ${title}: ${error.message}`, 'error');
                processedResults.push({
                    title,
                    description,
                    success: false,
                    skipped: false,
                    error: error.message
                });
            }

            setProgress(Math.round(((i + 1) / total) * 100));
            setResults([...processedResults]);
        }

        setCurrentItem(null);
        const successCount = processedResults.filter(r => r.success).length;
        const skippedCount = processedResults.filter(r => r.skipped).length;
        const failCount = processedResults.filter(r => !r.success && !r.skipped).length;
        addLog(`🎉 Bulk update completed! ${successCount} updated, ${skippedCount} skipped (already had desc), ${failCount} failed`, 'success');
        setResults(processedResults);
        setProcessing(false);
    };

    const downloadTemplate = () => {
        const csvContent = 'title,description\n"Example Product Title","This is the product description with details about the product."\n"Another Product","Another description here."';
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'description_update_template.csv';
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const downloadFailedProducts = () => {
        const failedProducts = results.filter(r => !r.success && !r.skipped);

        if (failedProducts.length === 0) {
            alert('No failed products to download');
            return;
        }

        let csvContent = 'title,description,error_reason\n';
        failedProducts.forEach(product => {
            const title = (product.title || 'N/A').replace(/"/g, '""');
            const description = (product.description || 'N/A').replace(/"/g, '""');
            const error = (product.error || 'Unknown error').replace(/"/g, '""');
            csvContent += `"${title}","${description}","${error}"\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `failed_description_updates_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const successCount = results.filter(r => r.success).length;
    const skippedCount = results.filter(r => r.skipped).length;
    const failCount = results.filter(r => !r.success && !r.skipped).length;

    return (
        <div>
            <div className="alert alert-info" style={{ marginBottom: '2rem' }}>
                <span>ℹ️</span>
                <div>
                    <strong>File Format:</strong>
                    <br />
                    Column A: <code>title</code> (required - exact product title)
                    <br />
                    Column B: <code>description</code> (required - new description)
                    <br />
                    <br />
                    <strong>⚠️ Important:</strong> Only products with <strong>NO existing description</strong> will be updated. Products that already have a description will be skipped.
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
                onClick={() => document.getElementById('bulk-desc-file-input').click()}
            >
                <FaUpload size={48} style={{ color: 'var(--primary)', marginBottom: '1rem' }} />
                <h3>Drop CSV or Excel file here or click to browse</h3>
                <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                    Supported formats: .csv, .xlsx, .xls
                </p>
                <input
                    id="bulk-desc-file-input"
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
                                    <th>Title</th>
                                    <th>Description</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.slice(0, 10).map((row, idx) => (
                                    <tr key={idx}>
                                        <td>{row.title || row.Title || row.TITLE || '-'}</td>
                                        <td style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {row.description || row.Description || row.DESCRIPTION || row.desc || row.Desc || row.DESC || '-'}
                                        </td>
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
                    {currentItem && (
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
                                    Processing {currentItem.index} of {currentItem.total}
                                </div>
                                <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                                    Title: <code>{currentItem.title}</code>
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
                                            log.type === 'success' ? '#51cf66' :
                                            log.type === 'warning' ? '#ffd43b' : '#aaa',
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

            {results.length > 0 && (
                <div style={{ marginTop: '2rem' }}>
                    <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                        <div className="alert alert-success" style={{ flex: 1, minWidth: '120px' }}>
                            <FaCheckCircle />
                            <span><strong>{successCount}</strong> updated</span>
                        </div>
                        <div className="alert alert-info" style={{ flex: 1, minWidth: '120px' }}>
                            <FaBan />
                            <span><strong>{skippedCount}</strong> skipped</span>
                        </div>
                        <div className="alert alert-error" style={{ flex: 1, minWidth: '120px' }}>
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
                                    <th>Title</th>
                                    <th>Details</th>
                                </tr>
                            </thead>
                            <tbody>
                                {results.map((result, idx) => (
                                    <tr key={idx}>
                                        <td>
                                            {result.success ? (
                                                <FaCheckCircle style={{ color: 'var(--success)' }} />
                                            ) : result.skipped ? (
                                                <FaBan style={{ color: '#ffd43b' }} />
                                            ) : (
                                                <FaTimesCircle style={{ color: 'var(--error)' }} />
                                            )}
                                        </td>
                                        <td>{result.title || '-'}</td>
                                        <td style={{
                                            fontSize: '0.85rem',
                                            color: result.success ? 'var(--success)' :
                                                result.skipped ? '#ffd43b' : 'var(--error)'
                                        }}>
                                            {result.success ? 'Description added' :
                                             result.skipped ? 'Already has description' :
                                             result.error || 'Failed'}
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

export default BulkDescriptionUpdateByTitle;
