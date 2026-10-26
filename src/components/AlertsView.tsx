import React, { useState, useEffect } from 'react';
import {
  Bell,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Package,
  ShoppingCart,
  RotateCcw,
  ShieldAlert,
  ArrowRight,
  Filter,
  Check,
  Trash2,
  Loader2,
} from 'lucide-react';
import { NavItemKey } from '../types';
import { fetchProductsApi, fetchOrdersApi } from '../services/api';

interface AlertItem {
  id: string;
  type: 'stock' | 'order' | 'system' | 'return';
  severity: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  timestamp: string;
  isRead: boolean;
  actionText?: string;
  targetTab?: NavItemKey;
}

interface AlertsViewProps {
  onNavigateToTab?: (tab: NavItemKey) => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({ onNavigateToTab }) => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<'All' | 'stock' | 'order' | 'system'>('All');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    async function loadAlerts() {
      setIsLoading(true);
      try {
        const [products, orders] = await Promise.all([
          fetchProductsApi(),
          fetchOrdersApi(),
        ]);
        if (!isMounted) return;

        const liveAlerts: AlertItem[] = [];

        // Low stock alerts
        (products || []).forEach((p, idx) => {
          if (p.status !== 'Archived' && p.stock === 0) {
            liveAlerts.push({
              id: `stock-zero-${p.id || idx}`,
              type: 'stock',
              severity: 'high',
              title: `Stockout Notice: ${p.name}`,
              description: '0 units remaining. Connected channel listings marked Out of Stock.',
              timestamp: 'Live',
              isRead: false,
              actionText: 'Restock Product',
              targetTab: 'Products',
            });
          } else if (p.status !== 'Archived' && p.stock < 10) {
            liveAlerts.push({
              id: `stock-low-${p.id || idx}`,
              type: 'stock',
              severity: 'medium',
              title: `Low Stock Warning: ${p.name}`,
              description: `Only ${p.stock} units remaining. Buffer threshold is 10 units.`,
              timestamp: 'Live',
              isRead: false,
              actionText: 'Manage Inventory',
              targetTab: 'Inventory',
            });
          }
        });

        // Processing order alerts
        const processingOrders = (orders || []).filter((o) => o.status === 'Processing' || o.status === 'Pending');
        if (processingOrders.length > 0) {
          liveAlerts.push({
            id: 'ord-pending',
            type: 'order',
            severity: 'medium',
            title: `${processingOrders.length} Order${processingOrders.length > 1 ? 's' : ''} Awaiting Fulfillment`,
            description: 'Orders received from connected sales channels awaiting courier dispatch.',
            timestamp: 'Live',
            isRead: false,
            actionText: 'View Orders',
            targetTab: 'Orders',
          });
        }

        // Return alerts
        const returnOrders = (orders || []).filter((o) => o.status === 'Returned');
        if (returnOrders.length > 0) {
          liveAlerts.push({
            id: 'ord-returned',
            type: 'return',
            severity: 'low',
            title: `${returnOrders.length} Return${returnOrders.length > 1 ? 's' : ''} Logged`,
            description: 'Customer returns recorded. Reversal inspection and restocking required.',
            timestamp: 'Live',
            isRead: true,
            actionText: 'Audit Returns',
            targetTab: 'Orders',
          });
        }

        setAlerts(liveAlerts);
      } catch {
        // preserve empty
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadAlerts();
    return () => {
      isMounted = false;
    };
  }, []);

  const unreadCount = alerts.filter((a) => !a.isRead).length;

  const filteredAlerts = alerts.filter((item) => {
    if (selectedFilter === 'All') return true;
    if (selectedFilter === 'order') return item.type === 'order' || item.type === 'return';
    return item.type === selectedFilter;
  });

  const markAllAsRead = () => {
    setAlerts(alerts.map((a) => ({ ...a, isRead: true })));
  };

  const toggleReadStatus = (id: string) => {
    setAlerts(
      alerts.map((a) => (a.id === id ? { ...a, isRead: !a.isRead } : a))
    );
  };

  const dismissAlert = (id: string) => {
    setAlerts(alerts.filter((a) => a.id !== id));
  };

  const getSeverityBadge = (severity: AlertItem['severity']) => {
    switch (severity) {
      case 'high':
        return (
          <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
            Urgent
          </span>
        );
      case 'medium':
        return (
          <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
            Action Needed
          </span>
        );
      case 'low':
        return (
          <span className="text-[10px] font-medium text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
            Info
          </span>
        );
    }
  };

  const getTypeIcon = (type: AlertItem['type']) => {
    switch (type) {
      case 'stock':
        return <Package className="w-4 h-4 text-amber-600" />;
      case 'order':
        return <ShoppingCart className="w-4 h-4 text-indigo-600" />;
      case 'return':
        return <RotateCcw className="w-4 h-4 text-rose-600" />;
      case 'system':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
              Business Alerts
            </h1>
            {unreadCount > 0 && (
              <span className="bg-indigo-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                {unreadCount} New
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            Operational warnings, low inventory thresholds, and order dispatch notifications.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllAsRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-600 bg-white border border-gray-200 rounded-lg hover:bg-indigo-50 transition-colors self-start sm:self-auto cursor-pointer shadow-xs"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Mark All as Read</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="bg-white border border-gray-200 rounded-xl p-3 shadow-xs flex items-center justify-between flex-wrap gap-2 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-gray-500 font-medium mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" />
            Filter by:
          </span>
          {[
            { key: 'All', label: `All (${alerts.length})` },
            { key: 'stock', label: `Inventory (${alerts.filter((a) => a.type === 'stock').length})` },
            { key: 'order', label: `Orders (${alerts.filter((a) => a.type === 'order' || a.type === 'return').length})` },
            { key: 'system', label: `System (${alerts.filter((a) => a.type === 'system').length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSelectedFilter(tab.key as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedFilter === tab.key
                  ? 'bg-gray-900 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-[11px] text-gray-400">
          Showing {filteredAlerts.length} operational alerts
        </span>
      </div>

      {/* Alerts List */}
      <div className="space-y-3">
        {filteredAlerts.map((alert) => (
          <div
            key={alert.id}
            className={`p-4 sm:p-5 rounded-xl border transition-all ${
              alert.isRead
                ? 'bg-white border-gray-200 text-gray-700'
                : 'bg-white border-indigo-200 shadow-xs ring-1 ring-indigo-50'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    alert.severity === 'high'
                      ? 'bg-rose-50 border border-rose-100'
                      : alert.severity === 'medium'
                      ? 'bg-amber-50 border border-amber-100'
                      : 'bg-blue-50 border border-blue-100'
                  }`}
                >
                  {getTypeIcon(alert.type)}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3
                      className={`text-sm font-bold ${
                        alert.isRead ? 'text-gray-900' : 'text-gray-950 font-bold'
                      }`}
                    >
                      {alert.title}
                    </h3>
                    {getSeverityBadge(alert.severity)}
                    {!alert.isRead && (
                      <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                    )}
                  </div>

                  <p className="text-xs text-gray-600 leading-relaxed max-w-2xl">
                    {alert.description}
                  </p>

                  <div className="flex items-center gap-4 pt-1 text-[11px] text-gray-400">
                    <span>{alert.timestamp}</span>

                    {alert.actionText && alert.targetTab && onNavigateToTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateToTab(alert.targetTab!)}
                        className="text-indigo-600 hover:text-indigo-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>{alert.actionText}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleReadStatus(alert.id)}
                  title={alert.isRead ? 'Mark as unread' : 'Mark as read'}
                  className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                >
                  <Check className={`w-4 h-4 ${alert.isRead ? 'text-gray-300' : 'text-indigo-600'}`} />
                </button>
                <button
                  type="button"
                  onClick={() => dismissAlert(alert.id)}
                  title="Dismiss alert"
                  className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}

        {filteredAlerts.length === 0 && (
          <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-gray-500 shadow-xs">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
            <p className="text-sm font-bold text-gray-900">All alerts resolved</p>
            <p className="text-xs text-gray-500 mt-1">
              There are no pending alerts in this category.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
