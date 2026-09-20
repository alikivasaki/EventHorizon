import { Route, Routes } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import Home from '@/pages/Home';
import Placeholder from '@/pages/Placeholder';

const comingSoon = (title: string) => (
  <Placeholder title={title} description="Η σελίδα αυτή δεν είναι ακόμα διαθέσιμη." />
);

// Τα placeholders αντικαθίστανται σταδιακά από τις πραγματικές σελίδες
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="login" element={comingSoon('Σύνδεση')} />
        <Route path="register" element={comingSoon('Εγγραφή')} />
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
