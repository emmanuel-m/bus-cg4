// Config Metro di Expo con il serializer di Sentry (debug ID per collegare le source map).
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname, {
  // Gli ErrorBoundary di Expo Router mandano a Sentry anche gli errori di disegno delle schermate.
  autoWrapExpoRouterErrorBoundary: true,
});
