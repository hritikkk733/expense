'use client';

import React, { useState, useEffect } from 'react';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface NotificationCount {
  unreadCount: number;
}

const fetchNotificationCount = async (): Promise<number> => {
  try {
    const res = await fetch('/api/notifications');
    if (res.ok) {
      const d = await res.json();
      return d.unreadCount || 0;
    }
  } catch {
    // ignore
  }
  return 0;
};

export function NotificationBell() {
  const [data, setData] = useState<NotificationCount>({ unreadCount: 0 });

  useEffect(() => {
    const load = async () => {
      const count = await fetchNotificationCount();
      setData({ unreadCount: count });
    };
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative">
      <Bell className="w-4 h-4" />
      {data.unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
          {data.unreadCount > 9 ? '9+' : data.unreadCount}
        </span>
      )}
    </div>
  );
}
