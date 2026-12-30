import { HashRouter as Router } from 'react-router-dom';
import ErrorBoundary from '../components/ErrorBoundary';
import ScrollToTop from '../components/ScrollToTop';
import AppProviders from './providers/AppProviders';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  return (
    <ErrorBoundary>
      <AppProviders>
        <Router>
          <ScrollToTop />
          <div className="relative min-h-dvh w-full">
            <AppRoutes />
          </div>
        </Router>
      </AppProviders>
    </ErrorBoundary>
  );
}
