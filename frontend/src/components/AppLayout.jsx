import React from 'react';
import Sidebar from './Sidebar';

/**
 * Main authenticated layout — Sidebar on the left, scrollable content on the right.
 */
const AppLayout = ({ children }) => {
  return (
    <div className="flex min-h-screen bg-[#0b0f19]">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};

export default AppLayout;
