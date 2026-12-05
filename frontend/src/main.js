import {loadCatalog,restoreCatalog,enableCatalogSync} from './services/catalog.js';
import { initSettings } from './features/settings.js';
import { initAuth } from './features/auth.js';
import { initModal } from './ui/modal.js';
import {page,user} from './core/state.js';
import { initNavigation, render } from './core/router.js';

initSettings();
initModal();
initNavigation();
// Older deployments continue to use the bundled catalog until the migration is installed.
restoreCatalog();
enableCatalogSync();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void loadCatalog().then(changed=>{if(changed&&user&&['home','mistakes'].includes(page))render()}).catch(e=>console.warn(e.message))});
try { await loadCatalog(); } catch (error) { console.warn(error.message); }
initAuth();
