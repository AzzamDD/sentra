import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import Layout from "./components/layout";
import { useUser } from "./context/UserContext";
import ActivityLog from "./page/ActivityLog";
import Dashboard from "./page/Dashboard";
import Kategori from "./page/Kategori";
import LoginPage from "./page/LoginPage";
import ManageUser from "./page/ManageUser";
import Merchant from "./page/Merchant";
import MerchantDetail from "./page/MerchantDetail";
import Produk from "./page/Produk";
import Role from "./page/Role";
import Setting from "./page/Setting";
import Transaksi from "./page/Transaksi";
import TransaksiBaru from "./page/TransaksiBaru";
import Warehouse from "./page/Warehouse";
import WarehouseDetail from "./page/WarehouseDetail";

function ProtectedLayout() {
  const { user, loading } = useUser();

  if (loading) return <p className="p-6 text-slate-500">Memuat...</p>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/produk" element={<Produk />} />
        <Route path="/kategori" element={<Kategori />} />
        <Route path="/warehouse" element={<Warehouse />} />
        <Route path="/warehouse/:id" element={<WarehouseDetail />} />
        <Route path="/merchant" element={<Merchant />} />
        <Route path="/merchant/:id" element={<MerchantDetail />} />
        <Route path="/transaksi" element={<Transaksi />} />
        <Route path="/transaksi/baru" element={<TransaksiBaru />} />
        <Route path="/role" element={<Role />} />
        <Route path="/manageuser" element={<ManageUser />} />
        <Route path="/activity-log" element={<ActivityLog />} />
        <Route path="/settings" element={<Setting />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}