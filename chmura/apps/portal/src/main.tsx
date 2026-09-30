import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createCloudApi } from './api/client';
import { App } from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App api={createCloudApi()} />
  </StrictMode>,
);
