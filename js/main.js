import {loadProjects} from './public/projects.js';
import {loadCertificates} from './public/certificates.js';
import {initContact} from './public/contact.js';
import './public/hero.js';
import './public/interactions.js';
document.addEventListener('DOMContentLoaded',()=>{loadProjects();loadCertificates();initContact();});
