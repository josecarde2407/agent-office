import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import ModeSelector from './ModeSelector';
import './styles.css';
createRoot(document.getElementById('root')!).render(<StrictMode><ModeSelector /></StrictMode>);
