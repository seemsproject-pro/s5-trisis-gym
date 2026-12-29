import React, { useState } from 'react';
import { NAV_ITEMS } from './navItems';

const positionOf = (tab) => (tab === 'edit_profile' ? NAV_ITEMS.length : NAV_ITEMS.findIndex((item) => item.id === tab));

/** Halaman baru masuk dari arah menu yang ditekan, seperti aplikasi HP. */
export default function PageTransition({ tab, children }) {
  const [page, setPage] = useState({ tab, from: '0px' });
  if (page.tab !== tab) {
    setPage({ tab, from: positionOf(tab) > positionOf(page.tab) ? '28px' : '-28px' });
  }
  return (
    <div key={tab} className="page-enter" style={{ '--page-from': page.from }}>
      {children}
    </div>
  );
}
