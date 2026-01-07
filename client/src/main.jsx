import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import axios from 'axios';

// Configure axios base URL from Vite env
// VITE_API_URL should be set in .env.production for production build
const apiUrl = import.meta.env.VITE_API_URL || '';
axios.defaults.baseURL = apiUrl;

// Helpful debug log (remove in production if desired)
console.log('Axios baseURL:', axios.defaults.baseURL || '(relative)');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);