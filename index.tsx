
import React from 'react';
import ReactDOM from 'react-dom/client';
// FIX: The App component is now wrapped in providers. The wrapper is the default export.
import AppWrapper from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <AppWrapper />
  </React.StrictMode>
);
