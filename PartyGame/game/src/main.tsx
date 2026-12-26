import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Guard } from './ui/Guard';
import './games/styles';
import './styles.css';
import './theme.css';

import { PACK } from '../shared/pack';
document.title = PACK.name;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Guard name="page" at="" broken={() => <div className="center-page"><h2>This page broke</h2><button className="btn big" onClick={() => location.reload()}>Fix it</button></div>}>
      <App />
    </Guard>
  </StrictMode>,
);
