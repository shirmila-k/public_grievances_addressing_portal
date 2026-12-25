import { Outlet } from 'react-router-dom';
import { useDisclosure } from '@/hooks';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

/**
 * Citizen workspace layout with persistent desktop sidebar and collapsible mobile drawer.
 */
export function DashboardLayout() {
  const sidebar = useDisclosure(false);

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Navbar
        showSidebarToggle
        isSidebarOpen={sidebar.isOpen}
        onToggleSidebar={sidebar.toggle}
      />
      <div className="flex flex-1">
        <Sidebar isOpen={sidebar.isOpen} onClose={sidebar.close} />
        <main
          id="main-content"
          className="flex-1 overflow-x-hidden px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
        >
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
