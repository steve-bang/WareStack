import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { roleLabel } from "@/domain/permissions";
import type { SessionUser } from "@/server/auth/current-user";
import { logoutAction } from "@/server/actions/auth";
import { MenuButton, SearchButton } from "./topbar-client";
import { WarehouseSwitch } from "./warehouse-switch";

export function Topbar({ user, warehouseId, warehouses, taskCount }: { user: SessionUser; warehouseId: string; warehouses: { id: string; name: string }[]; taskCount: number }) {
  return (
    <header className="topbar">
      <MenuButton />
      <WarehouseSwitch current={warehouseId} warehouses={warehouses} />
      <SearchButton />
      <span className="grow" />
      <Link className="iconbtn" href="/app/notifications" aria-label={`Việc cần xử lý, ${taskCount} việc`} title="Thông báo">
        <Icon name="bell" />
        {taskCount > 0 ? <b>{taskCount}</b> : null}
      </Link>
      <Link className="user" href="/app/settings/profile" style={{ color: "inherit" }} aria-label="Hồ sơ của tôi">
        <span className="avatar" aria-hidden="true">{user.initials}</span>
        <div>
          <strong>{user.name}</strong>
          <br />
          <span className="ws-muted">{roleLabel(user.role)}</span>
        </div>
      </Link>
      <form action={logoutAction}>
        <button className="iconbtn" type="submit" aria-label="Đăng xuất" title="Đăng xuất">
          <Icon name="logout" />
        </button>
      </form>
    </header>
  );
}
