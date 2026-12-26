import { Link, useLocation } from "react-router-dom";
import Dropdown from "../../../components/Dropdown";
import Icon from "../../../components/Icon";
import { useQuery } from "../../../hooks/useQuery";
import { getNotifications, markNotificationsRead } from "../api";

/** Cloche de la barre du haut, actualisée à chaque changement de page. */
export default function NotificationBell({ missionsUrl }: { missionsUrl: string }) {
  const { pathname } = useLocation();
  const { data, error, setData } = useQuery(`notifications:${pathname}`, getNotifications);
  const unread = data?.unread_count ?? 0;

  function markRead() {
    if (!data || unread === 0) return;
    // En cas d'échec, la pastille reviendra au prochain chargement.
    markNotificationsRead().then(
      () => setData({ ...data, unread_count: 0 }),
      () => {},
    );
  }

  return (
    <Dropdown
      label={unread > 0 ? `Notifications, ${unread} non lues` : "Notifications"}
      onOpen={markRead}
      triggerClassName="relative grid size-11 place-items-center rounded-full bg-canvas"
      trigger={
        <>
          <Icon name="bell" />
          {unread > 0 && (
            <span className="absolute top-[9px] right-2.5 size-[9px] rounded-full bg-coral" />
          )}
        </>
      }
    >
      {(close) => (
        <>
          <p className="px-3 py-2 font-bold">Notifications</p>
          {error && <p className="px-3 py-2 text-sm">{error}</p>}
          {data?.items.length === 0 && (
            <p className="px-3 py-2 text-sm text-muted">Rien de nouveau pour le moment.</p>
          )}
          {data?.items.map((item) => (
            <Link
              key={item.id}
              to={missionsUrl}
              onClick={close}
              className="block rounded-[9px] p-3 text-sm hover:bg-canvas"
            >
              <b className={item.is_read ? "font-medium" : ""}>{item.title}</b>
              <span className="block text-[13px] text-muted">{item.message}</span>
            </Link>
          ))}
        </>
      )}
    </Dropdown>
  );
}
