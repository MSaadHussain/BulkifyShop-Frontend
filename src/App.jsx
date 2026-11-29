import { useState, useEffect } from 'react';
import './App.css';
import MainPanel from './components/MainPanel';
import UpdatePanel from './components/UpdatePanel';
import { FaArrowLeft } from 'react-icons/fa';
import { api } from './services/api';

function App() {
    const [selectedOperation, setSelectedOperation] = useState(null);

    // If a bulk job is still running server-side (e.g. after closing/reopening
    // this tab), jump straight to its screen instead of the main menu.
    useEffect(() => {
        (async () => {
            try {
                const response = await api.getActiveJob();
                if (response.success && response.job) {
                    setSelectedOperation(response.job.operation);
                }
            } catch {
                // ignore - just show the main menu
            }
        })();
    }, []);

    const handleBack = () => {
        setSelectedOperation(null);
    };

    return (
        <div className="app">
            <header className="header">
                <h1>🛍️ Shopify Master</h1>
                <p>Manage your Shopify products with ease</p>
            </header>

            <div className="card">
                {selectedOperation ? (
                    <>
                        <button className="btn btn-secondary" onClick={handleBack} style={{ marginBottom: '2rem' }}>
                            <FaArrowLeft style={{ marginRight: '0.5rem' }} />
                            Back to Main Menu
                        </button>
                        <UpdatePanel operation={selectedOperation} />
                    </>
                ) : (
                    <MainPanel onSelectOperation={setSelectedOperation} />
                )}
            </div>

            <footer style={{
                textAlign: 'center',
                marginTop: '3rem',
                padding: '2rem',
                color: 'var(--text-secondary)',
                fontSize: '0.9rem'
            }}>
                <p>Shopify Master App • Built with React + Vite</p>
            </footer>
        </div>
    );
}

export default App;
