import {loadCatalog,restoreCatalog} from './services/catalog.js';
import { initSettings } from './features/settings.js';
import { initAuth } from './features/auth.js';
import { initModal } from './ui/modal.js';
import { initNavigation } from './core/router.js';

initSettings();
initModal();
initNavigation();
// Older deployments continue to use the bundled catalog until the migration is installed.
restoreCatalog();
try { await loadCatalog(); } catch (error) { console.warn(error.message); }
initAuth();
