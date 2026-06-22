import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from './components/layout/AdminLayout';
import ApiDocsPage from './pages/ApiDocsPage';
import BacktestPage from './pages/BacktestPage';
import DashboardPage from './pages/DashboardPage';
import EmployeesPage from './pages/EmployeesPage';
import EnrollPage from './pages/EnrollPage';
import VerifyPage from './pages/VerifyPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="verify" element={<VerifyPage />} />
          <Route path="enroll" element={<EnrollPage />} />
          <Route path="employees" element={<EmployeesPage />} />
          <Route path="backtest" element={<BacktestPage />} />
          <Route path="api-docs" element={<ApiDocsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
