import { Navigate, Route, Routes } from 'react-router-dom';

import { UserDirectoryPage } from '../pages/user-directory/UserDirectoryPage';
import { AppProviders } from './AppProviders';

export function App() {
  return (
    <AppProviders>
      <Routes>
        <Route path="/" element={<UserDirectoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppProviders>
  );
}
