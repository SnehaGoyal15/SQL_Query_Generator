import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { SQLProvider } from './context/SQLContext.jsx';
import { SecurityProvider } from './context/SecurityContext.jsx';
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SQLProvider>
          <SecurityProvider>
            <App />
            <Toaster position="top-right" />
          </SecurityProvider>
        </SQLProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

