import { ErrorBoundary } from '../components/layout/ErrorBoundary';
import { UpdatePrompt } from '../components/layout/UpdatePrompt';
import { AuthProvider } from './providers/AuthProvider';
import { SettingsProvider } from './providers/SettingsProvider';
import { ToastProvider } from './providers/ToastProvider';
import { AppRouter } from './router';

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SettingsProvider>
          <ToastProvider>
            <AppRouter />
            <UpdatePrompt />
          </ToastProvider>
        </SettingsProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
