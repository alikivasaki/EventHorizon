import { Route, Routes } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { MainLayout } from '@/components/layout/MainLayout';
import AdminCategories from '@/pages/admin/AdminCategories';
import AdminExport from '@/pages/admin/AdminExport';
import AdminUsers from '@/pages/admin/AdminUsers';
import EventDetails from '@/pages/EventDetails';
import Events from '@/pages/Events';
import Home from '@/pages/Home';
import EventCreate from '@/pages/manage/EventCreate';
import EventManage from '@/pages/manage/EventManage';
import Login from '@/pages/Login';
import MyEvents from '@/pages/manage/MyEvents';
import MessageCompose from '@/pages/MessageCompose';
import MessageDetail from '@/pages/MessageDetail';
import Messages from '@/pages/Messages';
import MyBookings from '@/pages/MyBookings';
import Profile from '@/pages/Profile';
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
          <Route path="export" element={<AdminExport />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route path="bookings" element={<MyBookings />} />
          <Route path="profile" element={<Profile />} />
          <Route path="manage" element={<MyEvents />} />
          <Route path="manage/new" element={<EventCreate />} />
          <Route path="manage/:eventID" element={<EventManage />} />
          <Route path="messages" element={<Messages />} />
          <Route path="messages/new/:eventID/:userID" element={<MessageCompose />} />
          <Route path="messages/:messageID" element={<MessageDetail />} />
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
