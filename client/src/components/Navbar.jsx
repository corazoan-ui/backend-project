import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  Layers,
  LayoutDashboard,
  Box,
  FilePlus,
  ClipboardList,
  Menu,
  X,
} from 'lucide-react';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleMenu = () => setMobileMenuOpen(!mobileMenuOpen);
  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand" onClick={closeMenu}>
          <Layers size={26} />
          <span>EquipmentReturn Desk</span>
        </Link>

        <button
          className="mobile-menu-btn"
          onClick={toggleMenu}
          aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'}
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

        <nav>
          <ul className={`nav-links ${mobileMenuOpen ? 'open' : ''}`}>
            <li className="nav-item">
              <NavLink to="/" onClick={closeMenu} className={({ isActive }) => (isActive ? 'active' : '')}>
                <LayoutDashboard size={18} />
                Dashboard
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/equipment" onClick={closeMenu} className={({ isActive }) => (isActive ? 'active' : '')}>
                <Box size={18} />
                Equipment Inventory
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/issues" onClick={closeMenu} className={({ isActive }) => (isActive ? 'active' : '')}>
                <ClipboardList size={18} />
                Issues History
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/issues/new" onClick={closeMenu} className={({ isActive }) => (isActive ? 'active' : '')}>
                <FilePlus size={18} />
                New Issue Handover
              </NavLink>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
