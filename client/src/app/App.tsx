import { Navigate, Route, Routes } from 'react-router-dom';

import { UserDirectoryPage } from '../pages/user-directory/UserDirectoryPage';
import { AppProviders } from './AppProviders';

export function App() {
  return (
    <AppProviders>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Routes>
        <Route path="/" element={<UserDirectoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppProviders>
  );
}
