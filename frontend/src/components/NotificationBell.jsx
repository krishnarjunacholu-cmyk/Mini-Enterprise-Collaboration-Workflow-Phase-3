import { useCallback, useEffect, useRef, useState } from "react";

import { getApiError } from "../api/axios";
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notificationApi";
import Alert from "./Alert";
import LoadingSpinner from "./LoadingSpinner";

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "None";
}

function typeLabel(value) {
  return (value || "system").replaceAll("_", " ");
}

export default function NotificationBell() {
  const panelRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadUnreadCount = useCallback(async () => {
    try {
      const data = await getUnreadCount();
      setUnreadCount(data.unread_count || 0);
    } catch {
      setUnreadCount(0);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getNotifications({ limit: 20 });
      setNotifications(data);
      await loadUnreadCount();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [loadUnreadCount]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadUnreadCount();
    const intervalId = window.setInterval(() => {
      void loadUnreadCount();
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, [loadUnreadCount]);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    window.document.addEventListener("mousedown", closeOnOutsideClick);
    return () => window.document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  async function togglePanel() {
    const nextOpen = !open;
    setOpen(nextOpen);
    setMessage("");
    if (nextOpen) {
      await loadNotifications();
    }
  }

  async function markRead(notificationId) {
    setSavingId(notificationId);
    setError("");
    setMessage("");
    try {
      const updated = await markNotificationRead(notificationId);
      setNotifications((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setMessage("Notification marked as read.");
      await loadUnreadCount();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSavingId(null);
    }
  }

  async function markAllRead() {
    setSavingId("all");
    setError("");
    setMessage("");
    try {
      await markAllNotificationsRead();
      setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
      setUnreadCount(0);
      setMessage("All notifications marked as read.");
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="relative" ref={panelRef}>
      <button className="btn-secondary relative px-3 py-2" type="button" onClick={togglePanel}>
        Alerts
        {unreadCount > 0 && (
          <span className="absolute -right-2 -top-2 min-w-5 rounded-full bg-rose-600 px-1.5 py-0.5 text-center text-xs font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-3 w-[min(92vw,420px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-200 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-950">Notifications</h2>
                <p className="mt-1 text-xs text-slate-500">{unreadCount} unread</p>
              </div>
              <button
                className="btn-secondary px-3 py-1.5 text-xs"
                disabled={savingId === "all" || unreadCount === 0}
                type="button"
                onClick={markAllRead}
              >
                Mark all read
              </button>
            </div>
            {error && <Alert className="mt-3">{error}</Alert>}
            {message && <Alert className="mt-3" type="success">{message}</Alert>}
          </div>

          <div className="max-h-[480px] overflow-y-auto">
            {loading ? (
              <div className="p-5">
                <LoadingSpinner label="Loading notifications..." />
              </div>
            ) : notifications.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No notifications yet</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {notifications.map((notification) => (
                  <article
                    className={`p-4 ${notification.is_read ? "bg-white" : "bg-indigo-50/50"}`}
                    key={notification.id}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold capitalize text-slate-700">
                            {typeLabel(notification.notification_type)}
                          </span>
                          {!notification.is_read && (
                            <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">
                              Unread
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-sm font-medium leading-5 text-slate-950">
                          {notification.message}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatDate(notification.created_at)}
                        </p>
                      </div>
                      {!notification.is_read && (
                        <button
                          className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                          disabled={savingId === notification.id}
                          type="button"
                          onClick={() => markRead(notification.id)}
                        >
                          {savingId === notification.id ? "Saving..." : "Read"}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
