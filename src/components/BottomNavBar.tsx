import React from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Boxes,
  Sparkles,
  Menu
} from 'lucide-react';
import { NavItemKey } from '../types';

interface BottomNavBarProps {
  currentTab: NavItemKey;
  onSelectTab: (tab: NavItemKey) => void;
  onOpenMobileMenu: () => void;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  currentTab,
  onSelectTab,
  onOpenMobileMenu,
}) => {
  const tabs = [
    { key: 'Dashboard' as NavItemKey, label: 'Home', icon: LayoutDashboard },
    { key: 'Orders' as NavItemKey, label: 'Orders', icon: ShoppingCart },
    { key: 'Inventory' as NavItemKey, label: 'Inventory', icon: Boxes },
    { key: 'AI Assistant' as NavItemKey, label: 'AI Hub', icon: Sparkles, isAi: true },
  ];

  const isMoreActive = ![
    'Dashboard',
    'Orders',
    'Inventory',
    'AI Assistant',
  ].includes(currentTab);

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white/95 backdrop-blur-md border-t border-gray-200 shadow-lg pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="flex items-center justify-around h-16 max-w-md mx-auto px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onSelectTab(tab.key)}
              className={`flex-1 flex flex-col items-center justify-center h-full min-h-[44px] py-1 px-1 transition-all cursor-pointer relative ${
                isActive
                  ? 'text-indigo-600 font-semibold'
                  : 'text-gray-500 hover:text-gray-900 font-normal'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon
                  className={`w-5 h-5 transition-transform ${
                    isActive ? 'scale-110 text-indigo-600 stroke-[2.25]' : 'stroke-[1.75]'
                  }`}
                />
                {tab.isAi && (
                  <span className="absolute -top-1 -right-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[9px] font-bold px-1 rounded-full leading-none py-0.5">
                    AI
                  </span>
                )}
              </div>
              <span className="text-[10px] mt-1 tracking-tight truncate max-w-[64px]">
                {tab.label}
              </span>
              {isActive && (
                <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-indigo-600" />
              )}
            </button>
          );
        })}

        {/* More Tab - Opens Full Drawer */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className={`flex-1 flex flex-col items-center justify-center h-full min-h-[44px] py-1 px-1 transition-all cursor-pointer relative ${
            isMoreActive
              ? 'text-indigo-600 font-semibold'
              : 'text-gray-500 hover:text-gray-900 font-normal'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <Menu
              className={`w-5 h-5 transition-transform ${
                isMoreActive ? 'scale-110 text-indigo-600 stroke-[2.25]' : 'stroke-[1.75]'
              }`}
            />
          </div>
          <span className="text-[10px] mt-1 tracking-tight truncate max-w-[64px]">
            {isMoreActive ? currentTab : 'More'}
          </span>
          {isMoreActive && (
            <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-indigo-600" />
          )}
        </button>
      </div>
    </nav>
  );
};
