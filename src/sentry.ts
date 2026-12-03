// Crash ed errori dai telefoni verso Sentry. Va importato per primo (index.ts).
// Privacy: niente PII, screenshot o gerarchia delle viste; dei breadcrumb restano navigazione e ciclo di vita.
// Senza DSN Sentry resta spento (per esempio prima di aver creato il progetto).
import * as Sentry from '@sentry/react-native';
import { isRunningInExpoGo } from 'expo';

import { filterBreadcrumb } from './sentryFilter';

export const SENTRY_DSN = '';

if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: __DEV__ ? 'development' : 'production',
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    tracesSampleRate: __DEV__ ? 1.0 : 0.2,
    enableNativeFramesTracking: !isRunningInExpoGo(),
    beforeBreadcrumb: filterBreadcrumb,
  });
}

export { Sentry };
