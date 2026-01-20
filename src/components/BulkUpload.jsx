import React, { useState } from 'react';
import Papa from 'papaparse';
import { FaUpload, FaFileAlt, FaCheckCircle, FaTimesCircle } from 'react-icons/fa';
import { api } from '../services/api';

function BulkUpload() {
    const [file, setFile] = useState(null);
    const [csvData, setCsvData] = useState([]);
    const [processing, setProcessing] = useState(false);
    const [results, setResults] = useState([]);
    const [progress, setProgress] = useState(0);

    const handleFileSelect = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile && selectedFile.type === 'text/csv') {
            setFile(selectedFile);
            parseCSV(selectedFile);
        } else {
            alert('Please select a valid CSV file');
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();

        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile && droppedFile.type === 'text/csv') {
            setFile(droppedFile);
            parseCSV(droppedFile);
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const parseCSV = (file) => {
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                setCsvData(results.data);
            },
            error: (error) => {
                console.error('CSV parsing error:', error);
                alert('Failed to parse CSV file');
            }
        });
    };

    const handleProcess = async () => {
        if (csvData.length === 0) {
            alert('No data to process');
            return;
        }

        setProcessing(true);
        setResults([]);
        setProgress(0);

        try {
            // Convert CSV data to API format
            const rows = csvData.map(row => ({
                barcode: row.barcode,
                action: row.action,
                price: row.price ? parseFloat(row.price) : undefined,
                imageUrl: row.image_url || row.imageUrl,
                stock: row.stock ? parseInt(row.stock) : undefined,
                locationId: row.location_id || row.locationId
            }));

            const result = await api.bulkProcess(rows);

            if (result.success) {
                setResults(result.results);
                setProgress(100);
            } else {
                alert('Bulk processing failed: ' + result.error);
            }
        } catch (err) {
            console.error('Bulk processing error:', err);
            alert('Failed to process bulk upload');
        } finally {
            setProcessing(false);
        }
    };

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    return (
        <div>
            <div
                className="file-upload"
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={() => document.getElementById('file-input').click()}
            >
                <FaUpload size={48} style={{ color: 'var(--primary)', marginBottom: '1rem' }} />
                <h3>Drop CSV file here or click to browse</h3>
                <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                    CSV should have columns: barcode, action, price, image_url, stock
                </p>
                <input
                    id="file-input"
                    type="file"
                    accept=".csv"
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                />
            </div>

            {file && (
                <div className="alert alert-info" style={{ marginTop: '1rem' }}>
                    <FaFileAlt />
                    <span>
                        <strong>{file.name}</strong> - {csvData.length} rows loaded
                    </span>
                </div>
            )}

            {csvData.length > 0 && (
                <>
                    <div className="table-container" style={{ marginTop: '1.5rem', maxHeight: '300px', overflow: 'auto' }}>
                        <table>
                            <thead>
                                <tr>
                                    <th>Barcode</th>
                                    <th>Action</th>
                                    <th>Price</th>
                                    <th>Image URL</th>
                                    <th>Stock</th>
                                </tr>
                            </thead>
                            <tbody>
                                {csvData.slice(0, 10).map((row, idx) => (
                                    <tr key={idx}>
                                        <td>{row.barcode}</td>
                                        <td>{row.action || '-'}</td>
                                        <td>{row.price || '-'}</td>
                                        <td>{row.image_url || row.imageUrl || '-'}</td>
                                        <td>{row.stock || '-'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {csvData.length > 10 && (
                            <p style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-secondary)' }}>
                                Showing first 10 of {csvData.length} rows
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
                                Process {csvData.length} Products
                            </>
                        )}
                    </button>
                </>
            )}

            {processing && (
                <div style={{ marginTop: '1.5rem' }}>
                    <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${progress}%` }}></div>
                    </div>
                    <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                        Processing products...
                    </p>
                </div>
            )}

            {results.length > 0 && (
                <div style={{ marginTop: '2rem' }}>
                    <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                        <div className="alert alert-success" style={{ flex: 1 }}>
                            <FaCheckCircle />
                            <span><strong>{successCount}</strong> successful</span>
                        </div>
                        <div className="alert alert-error" style={{ flex: 1 }}>
                            <FaTimesCircle />
                            <span><strong>{failCount}</strong> failed</span>
                        </div>
                    </div>

                    <div className="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Status</th>
                                    <th>Barcode</th>
                                    <th>Title</th>
                                    <th>Operations</th>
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
                                        <td>{result.barcode}</td>
                                        <td>{result.title || '-'}</td>
                                        <td>{result.operations || 0}</td>
                                        <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                            {result.error || 'Success'}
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

export default BulkUpload;
