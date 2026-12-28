"use client";

import { Bell, Check, History, Plus, Search, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PersonAvatar } from "@/components/shared/avatar";
import { NotificationRow, useUnread } from "@/components/shared/notification-row";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { settingsService } from "@/services";
import { Breadcrumbs } from "./breadcrumbs";
import { useQuickActions } from "./quick-actions";

export function Topbar({ onSearch }: { onSearch: () => void }) {
  return (
    <header data-print="hide" className="sticky top-0 z-30 flex h-13 items-center gap-2 border-b bg-background px-4 lg:px-6">
      <Breadcrumbs />
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        <button type="button" onClick={onSearch} className="hidden h-8 w-56 items-center gap-2 rounded-lg border border-input bg-card px-2.5 text-[0.8125rem] text-muted-foreground outline-none hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 md:flex">
          <Search className="size-4" aria-hidden /> Search
          <kbd className="ml-auto font-sans text-xs">Ctrl K</kbd>
        </button>
        <Button variant="ghost" size="icon" aria-label="Search" onClick={onSearch} className="md:hidden">
          <Search />
        </Button>
        <QuickAdd />
        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  );
}

function QuickAdd() {
  const actions = useQuickActions();
  if (!actions.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="hidden md:inline-flex">
          <Plus /> Record
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {actions.map(({ label, icon: Icon, run }) => (
          <DropdownMenuItem key={label} onSelect={run}>
            <Icon /> {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationBell() {
  const { notifications } = useApp();
  const { unread, isUnread } = useUnread();
  const [open, setOpen] = useState(false);
  const shown = (unread.length ? unread : notifications).slice(0, 6);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Notifications, ${unread.length} unread`} className="relative">
          <Bell />
          {unread.length > 0 && <span className="num absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-danger px-1 text-center text-[0.625rem] leading-4 font-semibold text-white">{unread.length > 99 ? "99+" : unread.length}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] gap-0 p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <p className="font-semibold">Notifications</p>
          {unread.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => void settingsService.markRead(unread.map((item) => item.id))}>
              Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-[60vh] divide-y overflow-y-auto">
          {shown.length ? shown.map((item) => <NotificationRow key={item.id} item={item} unread={isUnread(item.id)} onOpen={() => setOpen(false)} />) : <p className="px-4 py-8 text-center text-muted-foreground">Nothing needs your attention.</p>}
        </div>
        <Link href="/notifications" onClick={() => setOpen(false)} className="border-t px-4 py-2.5 text-center text-[0.8125rem] font-medium text-primary hover:bg-accent/45">
          All notifications ({notifications.length})
        </Link>
      </PopoverContent>
    </Popover>
  );
}

function UserMenu() {
  const { user, role, db, can } = useApp();
  const { run } = useAction();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`Account, ${user.name}`} className="ml-1 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/40">
        <PersonAvatar name={user.name} photo={user.photo} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <span className="block text-sm text-foreground">{user.name}</span>
          <span className="block font-normal">{role?.name}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserRound /> Your profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/activity">
            <History /> Activity log
          </Link>
        </DropdownMenuItem>
        {can("settings", "view") && (
          <DropdownMenuItem asChild>
            <Link href="/settings">
              <Settings /> Settings
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>View the app as</DropdownMenuLabel>
        {db.users
          .filter((item) => item.active)
          .map((item) => (
            <DropdownMenuItem key={item.id} onSelect={() => void run(() => settingsService.switchUser(item.id), `Now viewing as ${item.name}`)}>
              <Check className={item.id === user.id ? undefined : "opacity-0"} />
              <span className="min-w-0">
                <span className="block truncate">{item.name}</span>
                <span className="block text-xs text-muted-foreground">{db.roles.find((row) => row.id === item.roleId)?.name}</span>
              </span>
            </DropdownMenuItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
