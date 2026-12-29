import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { reportBlocked } from './app/core/monitoring/error-reporter';

document.addEventListener('securitypolicyviolation', (e) => reportBlocked(e));

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
