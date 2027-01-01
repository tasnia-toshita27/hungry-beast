'use client';

import { usePathname } from 'next/navigation';

export default function MainContainer({ children }) {
  const pathname = usePathname();
  const isFlushWorkspace = pathname?.startsWith('/admin');

  return (
    <main className={isFlushWorkspace ? 'main-content-flush' : 'main-content'}>
      {children}
    </main>
  );
}
