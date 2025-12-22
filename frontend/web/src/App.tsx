import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface PayrollStream {
  id: string;
  name: string;
  encryptedValue: string;
  publicValue1: number;
  publicValue2: number;
  description: string;
  creator: string;
  timestamp: number;
  isVerified: boolean;
  decryptedValue: number;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [streams, setStreams] = useState<PayrollStream[]>([]);
  const [filteredStreams, setFilteredStreams] = useState<PayrollStream[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingStream, setCreatingStream] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending", 
    message: "" 
  });
  const [newStreamData, setNewStreamData] = useState({ 
    name: "", 
    encryptedValue: "", 
    description: "" 
  });
  const [selectedStream, setSelectedStream] = useState<PayrollStream | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [activeFilter, setActiveFilter] = useState("all");
  const [stats, setStats] = useState({
    total: 0,
    verified: 0,
    totalValue: 0,
    average: 0
  });
  const [chartData, setChartData] = useState<number[]>([]);

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting } = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevm = async () => {
      if (!isConnected || isInitialized) return;
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error('FHEVM init error:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };
    initFhevm();
  }, [isConnected, isInitialized, initialize]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadData();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Load error:', error);
      } finally {
        setLoading(false);
      }
    };
    loadDataAndContract();
  }, [isConnected]);

  const loadData = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setStreams([]);
        return;
      }
      
      const isAvailable = await contract.isAvailable();
      if (!isAvailable) return;
      
      const businessIds = await contract.getAllBusinessIds();
      const streamsList: PayrollStream[] = [];
      let totalValue = 0;
      let verifiedCount = 0;
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          streamsList.push({
            id: businessId,
            name: businessData.name,
            encryptedValue: businessId,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            description: businessData.description,
            creator: businessData.creator,
            timestamp: Number(businessData.timestamp),
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0
          });
          
          if (businessData.isVerified) {
            totalValue += Number(businessData.decryptedValue) || 0;
            verifiedCount++;
          }
        } catch (e) {
          console.error('Error loading stream:', e);
        }
      }
      
      setStreams(streamsList);
      setFilteredStreams(streamsList);
      setStats({
        total: streamsList.length,
        verified: verifiedCount,
        totalValue: totalValue,
        average: verifiedCount > 0 ? totalValue / verifiedCount : 0
      });
      
      const chartPoints = streamsList
        .filter(s => s.isVerified)
        .map(s => s.decryptedValue)
        .slice(0, 10);
      setChartData(chartPoints);
    } catch (e) {
      console.error('Failed to load data:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setStreams([]);
    }
  };

  const handleSearch = (term: string) => {
    setSearchTerm(term);
    if (!term.trim()) {
      setFilteredStreams(streams);
      return;
    }
    const filtered = streams.filter(stream =>
      stream.name.toLowerCase().includes(term.toLowerCase()) ||
      stream.description.toLowerCase().includes(term.toLowerCase()) ||
      stream.creator.toLowerCase().includes(term.toLowerCase())
    );
    setFilteredStreams(filtered);
  };

  const applyFilter = (filter: string) => {
    setActiveFilter(filter);
    switch (filter) {
      case "verified":
        setFilteredStreams(streams.filter(s => s.isVerified));
        break;
      case "unverified":
        setFilteredStreams(streams.filter(s => !s.isVerified));
        break;
      default:
        setFilteredStreams(streams);
    }
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to create" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM initializing" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    setShowCreateModal(true);
  };

  const createStream = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingStream(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating with FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Contract not found");
      
      const streamValue = parseInt(newStreamData.encryptedValue) || 0;
      const businessId = `stream-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, streamValue);
      
      const tx = await contract.createBusinessData(
        businessId,
        newStreamData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        0,
        0,
        newStreamData.description
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Confirming transaction..." });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Stream created!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadData();
      setShowCreateModal(false);
      setNewStreamData({ name: "", encryptedValue: "", description: "" });
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Creation failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingStream(false); 
    }
  };

  const handleDecryptClick = async (streamId: string) => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    return await decryptData(streamId);
  };

  const decryptData = async (streamId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(streamId);
      if (businessData.isVerified) {
        const storedValue = Number(businessData.decryptedValue) || 0;
        
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadData();
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(streamId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(streamId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadData();
      
      setTransactionStatus({ visible: true, status: "success", message: "Verified!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("Data already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadData();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const renderChart = () => {
    if (chartData.length === 0) {
      return (
        <div className="chart-placeholder">
          <div className="placeholder-icon">📊</div>
          <p>No verified data yet</p>
          <p>Decrypt streams to see earnings chart</p>
        </div>
      );
    }
    
    const maxValue = Math.max(...chartData, 1);
    
    return (
      <div className="chart-container">
        <div className="chart-bars">
          {chartData.map((value, index) => (
            <div key={index} className="chart-bar">
              <div 
                className="bar-fill" 
                style={{ 
                  height: `${(value / maxValue) * 100}%`,
                  background: `linear-gradient(to top, #4f46e5, #7c73ff)`
                }}
              />
              <div className="bar-label">{value}</div>
            </div>
          ))}
        </div>
        <div className="chart-axis">
          {chartData.map((_, index) => (
            <div key={index} className="axis-label">S{index + 1}</div>
          ))}
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="fhe-spinner"></div>
      <p>Loading payroll system...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>fhePay-stream</h1>
          <p>Confidential On-chain Payroll</p>
        </div>
        
        <div className="header-actions">
          <div className="search-container">
            <input
              type="text"
              placeholder="Search streams..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="search-input"
            />
          </div>
          
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      <div className="main-layout">
        <div className="left-panel">
          <div className="panel-header">
            <h2>Payroll Streams</h2>
            <div className="filter-buttons">
              <button 
                className={`filter-btn ${activeFilter === "all" ? "active" : ""}`}
                onClick={() => applyFilter("all")}
              >
                All ({stats.total})
              </button>
              <button 
                className={`filter-btn ${activeFilter === "verified" ? "active" : ""}`}
                onClick={() => applyFilter("verified")}
              >
                Verified ({stats.verified})
              </button>
              <button 
                className={`filter-btn ${activeFilter === "unverified" ? "active" : ""}`}
                onClick={() => applyFilter("unverified")}
              >
                Encrypted ({stats.total - stats.verified})
              </button>
            </div>
            <button 
              onClick={handleCreateClick} 
              className="create-stream-btn"
              disabled={!isConnected || !isInitialized}
            >
              + New Stream
            </button>
          </div>
          
          <div className="streams-list">
            {filteredStreams.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">💸</div>
                <p>No payroll streams found</p>
                {searchTerm && (
                  <button 
                    className="clear-search-btn"
                    onClick={() => handleSearch("")}
                  >
                    Clear search
                  </button>
                )}
              </div>
            ) : filteredStreams.map((stream) => (
              <div 
                className={`stream-item ${selectedStream?.id === stream.id ? "selected" : ""}`} 
                key={stream.id}
                onClick={() => setSelectedStream(stream)}
              >
                <div className="stream-header">
                  <div className="stream-name">{stream.name}</div>
                  <div className={`stream-status ${stream.isVerified ? "verified" : "encrypted"}`}>
                    {stream.isVerified ? "✅ Verified" : "🔐 Encrypted"}
                  </div>
                </div>
                <div className="stream-description">{stream.description}</div>
                <div className="stream-meta">
                  <span>Creator: {stream.creator.substring(0, 6)}...{stream.creator.substring(38)}</span>
                  <span>Created: {new Date(stream.timestamp * 1000).toLocaleDateString()}</span>
                </div>
                {stream.isVerified && stream.decryptedValue > 0 && (
                  <div className="stream-value">Value: {stream.decryptedValue}</div>
                )}
              </div>
            ))}
          </div>
          
          <div className="stats-panel">
            <div className="stat-card">
              <div className="stat-icon">📈</div>
              <div className="stat-content">
                <div className="stat-value">{stats.total}</div>
                <div className="stat-label">Total Streams</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">🔐</div>
              <div className="stat-content">
                <div className="stat-value">{stats.verified}</div>
                <div className="stat-label">Verified</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">💰</div>
              <div className="stat-content">
                <div className="stat-value">{stats.totalValue}</div>
                <div className="stat-label">Total Value</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">⚖️</div>
              <div className="stat-content">
                <div className="stat-value">{stats.average.toFixed(1)}</div>
                <div className="stat-label">Average</div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="right-panel">
          <div className="chart-panel">
            <h2>Earnings Analytics</h2>
            {renderChart()}
            
            {selectedStream && (
              <div className="stream-detail">
                <h3>Stream Details</h3>
                <div className="detail-item">
                  <span>Name:</span>
                  <strong>{selectedStream.name}</strong>
                </div>
                <div className="detail-item">
                  <span>Description:</span>
                  <p>{selectedStream.description}</p>
                </div>
                <div className="detail-item">
                  <span>Status:</span>
                  <div className={`status-badge ${selectedStream.isVerified ? "verified" : "encrypted"}`}>
                    {selectedStream.isVerified ? "On-chain Verified" : "FHE Encrypted"}
                  </div>
                </div>
                <div className="detail-item">
                  <span>Value:</span>
                  <div className="value-display">
                    {selectedStream.isVerified ? 
                      `${selectedStream.decryptedValue} (Verified)` : 
                      "🔐 Encrypted Integer"
                    }
                  </div>
                </div>
                {!selectedStream.isVerified && (
                  <button 
                    className="decrypt-btn"
                    onClick={() => handleDecryptClick(selectedStream.id)}
                    disabled={!isConnected || isDecrypting || fheIsDecrypting}
                  >
                    {isDecrypting || fheIsDecrypting ? "Decrypting..." : "🔓 Verify Decryption"}
                  </button>
                )}
              </div>
            )}
            
            <div className="fhe-info-panel">
              <h3>FHE Process</h3>
              <div className="process-step">
                <div className="step-number">1</div>
                <div className="step-content">
                  <strong>Encrypt Integer</strong>
                  <p>Payroll amounts encrypted with FHE 🔐</p>
                </div>
              </div>
              <div className="process-step">
                <div className="step-number">2</div>
                <div className="step-content">
                  <strong>On-chain Storage</strong>
                  <p>Encrypted data stored on blockchain</p>
                </div>
              </div>
              <div className="process-step">
                <div className="step-number">3</div>
                <div className="step-content">
                  <strong>Offline Decryption</strong>
                  <p>Client-side FHE decryption</p>
                </div>
              </div>
              <div className="process-step">
                <div className="step-number">4</div>
                <div className="step-content">
                  <strong>On-chain Proof</strong>
                  <p>Zero-knowledge proof verification</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="create-modal">
            <div className="modal-header">
              <h2>Create Payroll Stream</h2>
              <button onClick={() => setShowCreateModal(false)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="fhe-notice">
                <strong>FHE 🔐 Encryption</strong>
                <p>Payroll amount encrypted as integer with Zama FHE</p>
              </div>
              
              <div className="form-group">
                <label>Stream Name *</label>
                <input 
                  type="text" 
                  value={newStreamData.name} 
                  onChange={(e) => setNewStreamData({...newStreamData, name: e.target.value})} 
                  placeholder="Enter stream name..." 
                />
              </div>
              
              <div className="form-group">
                <label>Monthly Amount (Integer) *</label>
                <input 
                  type="number" 
                  value={newStreamData.encryptedValue} 
                  onChange={(e) => setNewStreamData({...newStreamData, encryptedValue: e.target.value})} 
                  placeholder="Enter amount..." 
                  min="0"
                  step="1"
                />
                <div className="data-type-label">FHE Encrypted Integer</div>
              </div>
              
              <div className="form-group">
                <label>Description *</label>
                <input 
                  type="text" 
                  value={newStreamData.description} 
                  onChange={(e) => setNewStreamData({...newStreamData, description: e.target.value})} 
                  placeholder="Enter description..." 
                />
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowCreateModal(false)} className="cancel-btn">Cancel</button>
              <button 
                onClick={createStream} 
                disabled={creatingStream || isEncrypting || !newStreamData.name || !newStreamData.encryptedValue || !newStreamData.description} 
                className="submit-btn"
              >
                {creatingStream || isEncrypting ? "Creating..." : "Create Stream"}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {transactionStatus.visible && (
        <div className="notification">
          <div className={`notification-content ${transactionStatus.status}`}>
            {transactionStatus.status === "pending" && <div className="spinner"></div>}
            {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
            {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            <div className="notification-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;