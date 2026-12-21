import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/vt323/400.css';
import '@fontsource/libre-baskerville/400.css';
import '@fontsource/libre-baskerville/700.css';
import App from './App.jsx';
import './styles.css';

const root = createRoot(document.getElementById('root'));
root.render(<App />);
