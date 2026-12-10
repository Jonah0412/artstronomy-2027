import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource-variable/instrument-sans/index.css';
import '@fontsource/ibm-plex-mono/400.css';
import 'lenis/dist/lenis.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/type.css';
import './styles/grid.css';
import './styles/stage.css';
import './styles/sections/mt.css';
import './styles/sections/ui.css';
import './styles/sections/chrome.css';
import './styles/sections/prologue.css';
import './styles/sections/atelier.css';
import './styles/sections/orrery.css';
import './styles/sections/gallery.css';
import './styles/sections/nights.css';
import './styles/sections/visit.css';
import './styles/sections/asked.css';
import './styles/sections/finale.css';
import App from './App.jsx';
import { detectFormats } from './lib/images.js';

// Know whether AVIF decodes before any image URL is chosen.
detectFormats().then(() => createRoot(document.getElementById('root')).render(<App />));
