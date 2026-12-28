import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { DashboardPage } from './pages/DashboardPage';
import { NovoChecklistPage } from './pages/NovoChecklistPage';
import { ExecucaoChecklistPage } from './pages/ExecucaoChecklistPage';
import { PublicClientPhotosPage } from './pages/PublicClientPhotosPage';
import { AdminModelosPage } from './pages/AdminModelosPage';
import { AdminImportacaoPage } from './pages/AdminImportacaoPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/novo" element={<NovoChecklistPage />} />
        <Route path="/checklists/:codChecklist" element={<ExecucaoChecklistPage />} />
        <Route path="/publico/fotos/:token" element={<PublicClientPhotosPage />} />
        <Route path="/admin/modelos" element={<AdminModelosPage />} />
        <Route path="/admin/importacao" element={<AdminImportacaoPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
