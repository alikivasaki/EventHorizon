import { Route, Routes } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { MainLayout } from '@/components/layout/MainLayout';
import AdminCategories from '@/pages/admin/AdminCategories';
import AdminUsers from '@/pages/admin/AdminUsers';
import EventDetails from '@/pages/EventDetails';
import Events from '@/pages/Events';
import Home from '@/pages/Home';
import Login from '@/pages/Login';
import Placeholder from '@/pages/Placeholder';
import Register from '@/pages/Register';
import RegisterPending from '@/pages/RegisterPending';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="register/pending" element={<RegisterPending />} />
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminUsers />} />
          <Route path="categories" element={<AdminCategories />} />
        </Route>
        <Route path="events" element={<Events />} />
        <Route path="events/:eventID" element={<EventDetails />} />
        <Route
          path="*"
          element={
            <Placeholder title="Η σελίδα δεν βρέθηκε" description="Το URL που άνοιξες δεν υπάρχει." />
          }
        />
      </Route>
    </Routes>
  );
}
