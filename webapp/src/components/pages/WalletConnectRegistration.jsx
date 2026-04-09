import { useState, useEffect, useRef } from 'react';
import BlockchainService from '../../services/BlockchainService';
import config from '../../config/env';
import logo from '../../assets/logo.png';
import loginPreview from '../../assets/loginPreview.png';
import './WalletConnectRegistration.css';

function WalletConnectRegistration({ walletAddress, onComplete }) {
  const [phase, setPhase] = useState('ready'); // ready | sending | waiting | error
  const [txHash, setTxHash] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const pollRef = useRef(null);

  // Poll backend for registration confirmation while in 'waiting' phase
  useEffect(() => {
    if (phase !== 'waiting' || !walletAddress) return;

    pollRef.current = setInterval(async () => {
      try {
        const apiBase = config.API_BASE_URL || '';
        const resp = await fetch(`${apiBase}/user/wallet/check/${walletAddress}`, {
          headers: { 'ngrok-skip-browser-warning': 'true' },
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data?.payload?.isRegistered) {
            clearInterval(pollRef.current);
            onComplete();
          }
        }
      } catch {
        // ignore polling errors
      }
    }, 5000);

    return () => clearInterval(pollRef.current);
  }, [phase, walletAddress, onComplete]);

  const handleRegister = async () => {
    setPhase('sending');
    setErrorMessage(null);

    const result = await BlockchainService.registerUser(walletAddress);

    if (result.success) {
      setTxHash(result.transactionHash);
      setPhase('waiting');
    } else {
      if (result.error?.includes('rejected by user') || result.error?.includes('cancelled by user')) {
        setErrorMessage('Registration cancelled. Please try again.');
      } else if (result.error?.includes('insufficient funds') || result.error?.includes('Insufficient')) {
        setErrorMessage('Insufficient Sepolia ETH for gas fees.');
      } else {
        setErrorMessage(result.error || 'Registration failed. Please try again.');
      }
      setPhase('error');
    }
  };

  const renderContent = () => {
    switch (phase) {
      case 'ready':
        return (
          <>
            <div className="reg-heading-card">
              <h2 className="reg-heading">Register on Blockchain</h2>
              <p className="reg-subtext">
                To use Redatium, your wallet needs to be registered on the blockchain.
                This is a one-time transaction that costs a small amount of gas.
              </p>
            </div>
            <div className="reg-actions-card">
              <div className="reg-info-row">
                <span className="reg-info-icon">&#9879;</span>
                <div>
                  <p className="reg-info-title">One-time registration</p>
                  <p className="reg-info-subtitle">Requires Sepolia ETH for gas</p>
                </div>
              </div>
              <button className="reg-btn" onClick={handleRegister}>
                Register Now
              </button>
            </div>
          </>
        );

      case 'sending':
        return (
          <div className="reg-modal">
            <div className="reg-dots">
              <span className="reg-dot"></span>
              <span className="reg-dot"></span>
              <span className="reg-dot"></span>
            </div>
            <p className="reg-modal-text">Sending registration transaction...</p>
            <p className="reg-modal-subtext">Please approve in MetaMask</p>
          </div>
        );

      case 'waiting':
        return (
          <div className="reg-modal">
            <div className="reg-dots">
              <span className="reg-dot"></span>
              <span className="reg-dot"></span>
              <span className="reg-dot"></span>
            </div>
            <p className="reg-modal-text">Transaction submitted!</p>
            <p className="reg-modal-subtext">Waiting for blockchain confirmation...</p>
            {txHash && (
              <p className="reg-tx-hash">
                Tx: {txHash.slice(0, 10)}...{txHash.slice(-8)}
              </p>
            )}
          </div>
        );

      case 'error':
        return (
          <>
            <div className="reg-heading-card">
              <h2 className="reg-heading">Registration Failed</h2>
              <p className="reg-subtext">{errorMessage}</p>
            </div>
            <div className="reg-actions-card">
              <button className="reg-btn" onClick={handleRegister}>
                Try Again
              </button>
            </div>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <div className="wallet-reg-page">
      <div className="wallet-reg-left">
        <img src={loginPreview} alt="Registration" className="reg-preview-image" />
      </div>
      <div className="wallet-reg-right">
        <div className="reg-form">
          <div className="reg-brand">
            <img src={logo} alt="Redatium Logo" className="reg-brand-icon" />
            <span className="reg-brand-name">Redatium</span>
          </div>
          {renderContent()}
        </div>
      </div>
    </div>
  );
}

export default WalletConnectRegistration;
