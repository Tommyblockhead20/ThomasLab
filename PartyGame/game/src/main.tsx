import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './games/styles';
import './styles.css';
import './theme.css';

import { PACK } from '../shared/pack';
document.title = PACK.name;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
