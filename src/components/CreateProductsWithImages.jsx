import React, { useState, useRef, useEffect } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { FaUpload, FaFileAlt, FaCheckCircle, FaTimesCircle, FaDownload, FaSearch, FaImage } from 'react-icons/fa';
import { api } from '../services/api';

function CreateProductsWithImages() {
    const [file, setFile] = useState(null);
    const [data, setData] = useState([]);
    const [imageUrls, setImageUrls] = useState({}); // rowIndex -> url
    const [creating, setCreating] = useState(false);
    const [results, setResults] = useState([]);
    const [progress, setProgress] = useState(0);
    const [logs, setLogs] = useState([]);
    const logsEndRef = useRef(null);

    useEffect(() => {
        logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [logs]);

    const addLog = (message, type = 'info') => {
        const timestamp = new Date().toLocaleTimeString();
        setLogs(prev => [...prev, { timestamp, message, type }]);
    };

    const getTitle = (row) => row.title || row.Title || '';
    const getField = (row, name) => row[name] ?? row[name.charAt(0).toUpperCase() + name.slice(1)] ?? '';

    const parseFile = (selectedFile) => {
        const fileExtension = selectedFile.name.split('.').pop().toLowerCase();

        if (fileExtension === 'csv') {
            Papa.parse(selectedFile, {
                header: true,
                skipEmptyLines: true,
                complete: (result) => {
                    setData(result.data);
                    setImageUrls({});
                    setResults([]);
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
                    setImageUrls({});
                    setResults([]);
                } catch (error) {
                    console.error('Excel parsing error:', error);
                    alert('Failed to parse Excel file');
                }
            };
            reader.readAsBinaryString(selectedFile);
        } else {
            alert('Please select a CSV or Excel file');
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

    const searchGoogleImages = (title) => {
        const url = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(title)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    const handleImageUrlChange = (idx, value) => {
        setImageUrls(prev => ({ ...prev, [idx]: value }));
    };

    const downloadTemplate = () => {
        const csvContent = `title,price,barcode,description,category,status\nExample Product,19.99,1234567890123,Example description,Example Category,draft`;
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'create_products_template.csv';
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const handleCreate = async () => {
        if (data.length === 0) {
            alert('No data to process');
            return;
        }

        setCreating(true);
        setResults([]);
        setProgress(0);
        setLogs([]);

        const processedResults = [];
        const total = data.length;
        const withImages = data.filter((_, idx) => imageUrls[idx]).length;

        addLog(`🚀 Creating ${total} products (${withImages} with an image, ${total - withImages} without)`, 'info');

        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            const title = getTitle(row);
            const imageUrl = imageUrls[i] || '';

            if (!title) {
                addLog(`❌ Skipping row ${i + 1}: Missing title`, 'error');
                processedResults.push({ title: 'N/A', success: false, error: 'Missing title' });
                setProgress(Math.round(((i + 1) / total) * 100));
                setResults([...processedResults]);
                continue;
            }

            addLog(`⚙️ Creating "${title}"${imageUrl ? ' with image' : ' (no image)'}...`, 'info');

            try {
                const result = await api.createProduct({
                    title,
                    price: getField(row, 'price'),
                    barcode: getField(row, 'barcode'),
                    description: getField(row, 'description'),
                    category: getField(row, 'category'),
                    status: getField(row, 'status'),
                    imageUrl
                });

                if (result.success) {
                    addLog(`✅ Created "${title}"`, 'success');
                } else {
                    const errorMsg = typeof result.error === 'object' ? JSON.stringify(result.error) : result.error;
                    addLog(`❌ Failed to create "${title}": ${errorMsg}`, 'error');
                }

                processedResults.push({
                    title,
                    imageUrl,
                    success: result.success,
                    error: result.success ? null : result.error,
                    productId: result.data?.productId
                });
            } catch (err) {
                const errorMsg = err.message || 'Creation failed';
                addLog(`❌ Error creating "${title}": ${errorMsg}`, 'error');
                processedResults.push({ title, imageUrl, success: false, error: errorMsg });
            }

            setProgress(Math.round(((i + 1) / total) * 100));
            setResults([...processedResults]);
        }

        addLog(`🎉 Done! ${processedResults.filter(r => r.success).length}/${total} created`, 'success');
        setCreating(false);
    };

    const downloadFailed = () => {
        const failed = results.filter(r => !r.success);
        if (failed.length === 0) {
            alert('No failed products to download');
            return;
        }
        let csvContent = 'title,error_reason\n';
        failed.forEach(r => {
            const error = (typeof r.error === 'object' ? JSON.stringify(r.error) : r.error || 'Unknown error').replace(/"/g, '""');
            csvContent += `"${r.title}","${error}"\n`;
        });
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `failed_products_create_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    return (
        <div>
            <div className="alert alert-info" style={{ marginBottom: '2rem' }}>
                <span>ℹ️</span>
                <div>
                    <strong>File Format:</strong>
                    <br />
                    Column: <code>title</code> (required). Optional: <code>price</code>, <code>barcode</code>, <code>description</code>, <code>category</code>, <code>status</code> (active/draft/archived, defaults to draft).
                    <br />
                    For each row, click <strong>Search</strong> to open Google Images for that title in a new tab, then paste the image URL you like back into the row.
                </div>
            </div>

            <button className="btn btn-secondary" onClick={downloadTemplate} style={{ marginBottom: '1.5rem' }}>
                <FaDownload style={{ marginRight: '0.5rem' }} />
                Download Template
            </button>

            <div
                className="file-upload"
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={() => document.getElementById('create-file-input').click()}
            >
                <FaUpload size={48} style={{ color: 'var(--primary)', marginBottom: '1rem' }} />
                <h3>Drop CSV or Excel file here or click to browse</h3>
                <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                    Supported formats: .csv, .xlsx, .xls
                </p>
                <input
                    id="create-file-input"
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                />
            </div>

            {file && (
                <div className="alert alert-info" style={{ marginTop: '1rem' }}>
                    <FaFileAlt />
                    <span><strong>{file.name}</strong> - {data.length} rows loaded</span>
                </div>
            )}

            {data.length > 0 && !creating && results.length === 0 && (
                <>
                    <div className="table-container" style={{ marginTop: '1.5rem', maxHeight: '500px', overflow: 'auto' }}>
                        <table>
                            <thead>
                                <tr>
                                    <th>Title</th>
                                    <th>Search</th>
                                    <th>Image URL</th>
                                    <th>Preview</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((row, idx) => {
                                    const title = getTitle(row);
                                    const url = imageUrls[idx] || '';
                                    return (
                                        <tr key={idx}>
                                            <td>{title || <span style={{ color: 'var(--error)' }}>Missing title</span>}</td>
                                            <td>
                                                <button
                                                    className="btn btn-small btn-secondary"
                                                    onClick={() => searchGoogleImages(title)}
                                                    disabled={!title}
                                                >
                                                    <FaSearch style={{ marginRight: '0.4rem' }} />
                                                    Search
                                                </button>
                                            </td>
                                            <td>
                                                <input
                                                    type="url"
                                                    className="input"
                                                    placeholder="Paste image URL..."
                                                    value={url}
                                                    onChange={(e) => handleImageUrlChange(idx, e.target.value)}
                                                    style={{ padding: '0.4rem 0.6rem', fontSize: '0.85rem', minWidth: '220px' }}
                                                />
                                            </td>
                                            <td>
                                                {url ? (
                                                    <img
                                                        src={url}
                                                        alt="preview"
                                                        style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--border)' }}
                                                        onError={(e) => { e.target.style.display = 'none'; }}
                                                    />
                                                ) : (
                                                    <FaImage style={{ color: 'var(--text-secondary)', opacity: 0.4 }} size={20} />
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <button
                        className="btn"
                        onClick={handleCreate}
                        disabled={creating}
                        style={{ width: '100%', marginTop: '1.5rem' }}
                    >
                        <FaUpload style={{ marginRight: '0.5rem' }} />
                        Create {data.length} Products in Shopify
                    </button>
                </>
            )}

            {creating && (
                <div style={{ marginTop: '1.5rem' }}>
                    <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${progress}%` }}></div>
                    </div>
                    <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginTop: '0.5rem', fontWeight: '600' }}>
                        {progress}% Complete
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
                            {logs.map((log, idx) => (
                                <div
                                    key={idx}
                                    style={{
                                        padding: '0.25rem 0',
                                        color: log.type === 'error' ? '#ff6b6b' : log.type === 'success' ? '#51cf66' : '#aaa',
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
                        <div className="alert alert-success" style={{ flex: 1, minWidth: '150px' }}>
                            <FaCheckCircle />
                            <span><strong>{successCount}</strong> created</span>
                        </div>
                        <div className="alert alert-error" style={{ flex: 1, minWidth: '150px' }}>
                            <FaTimesCircle />
                            <span><strong>{failCount}</strong> failed</span>
                        </div>
                    </div>

                    {failCount > 0 && (
                        <button className="btn btn-secondary" onClick={downloadFailed} style={{ marginBottom: '1rem', width: '100%' }}>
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
                                    <th>Image</th>
                                    <th>Details</th>
                                </tr>
                            </thead>
                            <tbody>
                                {results.map((r, idx) => (
                                    <tr key={idx}>
                                        <td>
                                            {r.success ? <FaCheckCircle style={{ color: 'var(--success)' }} /> : <FaTimesCircle style={{ color: 'var(--error)' }} />}
                                        </td>
                                        <td>{r.title}</td>
                                        <td>{r.imageUrl ? 'Yes' : 'No'}</td>
                                        <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                            {r.success ? 'Created' : (typeof r.error === 'object' ? JSON.stringify(r.error) : r.error)}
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

export default CreateProductsWithImages;
