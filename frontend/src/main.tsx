import { bootstrap } from './auth/bootstrap';

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root element #root was not found.');
}

void bootstrap(container);
