import { useEffect, useState } from 'react';

/**
 * Scroll-spy: επιστρέφει το id της ενότητας που βρίσκεται τη στιγμή αυτή
 * κάτω από το sticky header (header + tab bar).
 *
 * @param ids      τα ids των ενοτήτων, με τη σειρά που εμφανίζονται στη σελίδα
 * @param offsetPx το συνολικό ύψος των sticky στοιχείων στο πάνω μέρος
 *
 * Το `scrollToSection` κάνει smooth scroll και κρατά ενεργή την ενότητα που επέλεξε ο
 * χρήστης, γιατί οι τελευταίες (κοντές) ενότητες δεν μπορούν πάντα να φτάσουν στο offset.
 * Το κλείδωμα λήγει μόλις ο χρήστης σκρολάρει μόνος του.
 */
export function useActiveSection(ids: string[], offsetPx: number) {
  const [spyId, setSpyId] = useState<string | null>(null);
  const [lockedId, setLockedId] = useState<string | null>(null);
  const idsKey = ids.join('|');

  useEffect(() => {
    const sections = idsKey
      .split('|')
      .filter(Boolean)
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const update = () => {
      // Ενεργή είναι η τελευταία ενότητα της οποίας η κορυφή έχει περάσει το offset
      let current: string | null = null;
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= offsetPx + 1) current = section.id;
      }
      // Στο τέλος της σελίδας οι τελευταίες ενότητες δεν φτάνουν ποτέ στο offset
      const atBottom =
        window.scrollY > 0 &&
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atBottom) current = sections[sections.length - 1].id;
      setSpyId(current);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [idsKey, offsetPx]);

  // Το smooth scroll του browser δεν στέλνει wheel/touch/key events, μόνο ο χρήστης
  useEffect(() => {
    if (lockedId === null) return;
    const release = () => setLockedId(null);
    const events = ['wheel', 'touchmove', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, release, { passive: true, once: true }));
    return () => events.forEach((e) => window.removeEventListener(e, release));
  }, [lockedId]);

  const scrollToSection = (id: string) => {
    setLockedId(id);
    // Το scroll-mt των sections αφήνει χώρο για το sticky header + tabs
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return { activeId: lockedId ?? spyId, scrollToSection };
}
