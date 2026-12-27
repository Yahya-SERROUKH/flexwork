import { request } from "../../api/client";
import type { NotificationList } from "./types";

export function getNotifications(signal?: AbortSignal): Promise<NotificationList> {
  return request("/notifications", { signal });
}

export function markNotificationsRead(): Promise<void> {
  return request("/notifications/read", { method: "POST" });
}
