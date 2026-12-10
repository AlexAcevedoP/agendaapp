import { useEffect, useRef } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { appagendaDb } from '@/lib/firebase';

export function useProgPagosSync(onChanged: () => void) {
  const isFirstSnapshot = useRef(true);

  useEffect(() => {
    if (!appagendaDb) return;

    isFirstSnapshot.current = true;

    const unsubscribe = onSnapshot(
      doc(appagendaDb, 'sync', 'programacion-pagos'),
      () => {
        if (isFirstSnapshot.current) {
          isFirstSnapshot.current = false;
          return;
        }
        onChanged();
      }
    );

    return () => unsubscribe();
  }, [onChanged]);
}
