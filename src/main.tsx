/**
 * main.tsx
 * Purpose: start React, load the self-hosted Inter font, and register the service worker
 * that makes ReStart work offline after the first visit (ADR 001).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/inter';
import './ui/tokens.css';
import { App } from './App';

registerSW({ immediate: true });

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
