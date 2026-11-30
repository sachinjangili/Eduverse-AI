import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

export const Layout: React.FC = () => {
  return (
    <div className="min-h-screen app-bg-canvas flex flex-col">
      <div className="sticky top-0 z-40 px-4 pt-3 space-y-2.5 max-w-7xl mx-auto w-full">
        <Navbar />
        <Sidebar />
      </div>
      <main className="flex-1 px-4 py-6 lg:px-6 max-w-7xl mx-auto w-full">
        <Outlet />
      </main>
    </div>
  );
};
