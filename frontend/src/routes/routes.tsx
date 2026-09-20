import { Route, Routes } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import Home from '@/pages/Home';
import Login from '@/pages/Login';
import Placeholder from '@/pages/Placeholder';
import Register from '@/pages/Register';
import RegisterPending from '@/pages/RegisterPending';

const comingSoon = (title: string) => (
  <Placeholder title={title} description="Η σελίδα αυτή δεν είναι ακόμα διαθέσιμη." />
);

// Τα placeholders αντικαθίστανται σταδιακά από τις πραγματικές σελίδες
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="register/pending" element={<RegisterPending />} />
        <Route path="events" element={comingSoon('Εκδηλώσεις')} />
        <Route path="events/:eventID" element={comingSoon('Λεπτομέρειες εκδήλωσης')} />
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
