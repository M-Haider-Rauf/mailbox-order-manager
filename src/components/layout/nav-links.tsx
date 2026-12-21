"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  Menu,
  Users,
  Inbox,
  Layers,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import type { AuthUser } from "@/dal/auth.dal";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Brand } from "./brand";
import { LogoutButton } from "./logout-button";
import { cn } from "@/lib/utils";

export function NavLinks({
  name,
  email,
  role,
}: Pick<AuthUser, "name" | "email" | "role">) {
  const pathname = usePathname();
  const from = useSearchParams().get("from");
  const currentSection = pathname.startsWith("/orders/")
    ? role === "admin" && from !== "mine"
      ? "/admin/orders"
      : "/orders"
    : pathname;
  const [open, setOpen] = useState(false);
  if (pathname === "/login") return null;
  const items = [
    ...(role === "admin"
      ? [
          { href: "/admin/orders", label: "All orders", icon: Layers },
          { href: "/admin/users", label: "Users", icon: Users },
        ]
      : []),
    {
      href: "/orders",
      label: role === "admin" ? "My orders" : "Orders",
      icon: Inbox,
    },
  ];
  const links = items.map(({ href, label, icon: Icon }) => {
    const active = currentSection === href;
    return (
      <Link
        key={href}
        href={href}
        onClick={() => setOpen(false)}
        aria-current={
          active ? (pathname === href ? "page" : "location") : undefined
        }
        className={cn(
          "flex gap-2 items-center font-medium py-3 px-3 rounded-md md:rounded-none md:border-b-[3px] md:pt-[15px]",
          active
            ? "bg-accent md:bg-transparent border-primary font-semibold"
            : "text-muted-foreground border-transparent hover:text-foreground hover:bg-muted",
        )}
      >
        <Icon size={17} />
        {label}
      </Link>
    );
  });
  return (
    <header className="bg-background sticky top-0 z-30 border-b">
      <div className="flex items-center gap-2 min-h-16 mx-auto max-w-7xl px-4 sm:px-8 md:gap-9">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open navigation"
              className="md:hidden"
            >
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent
            className="w-[min(90vw,320px)]"
            side="left"
            aria-describedby={undefined}
          >
            <SheetHeader>
              <SheetTitle>
                <Brand />
              </SheetTitle>
            </SheetHeader>
            <ScrollArea className="min-h-0 flex-1">
              <nav aria-label="Mobile" className="px-3">
                {links}
              </nav>
            </ScrollArea>
          </SheetContent>
        </Sheet>
        <Link href="/" className="flex">
          <Brand />
        </Link>
        <nav aria-label="Primary" className="hidden md:flex self-stretch gap-1">
          {links}
        </nav>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              aria-label="Account menu"
              className="ml-auto h-12 px-1"
            >
              <Avatar>
                <AvatarFallback className="bg-foreground text-white text-xs font-semibold">
                  {name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((word) => word[0])
                    .join("")
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="hidden lg:block text-left">
                <span className="block font-semibold max-w-40 truncate">
                  {name}
                </span>
                <span className="block capitalize text-xs text-muted-foreground">
                  {role}
                </span>
              </span>
              <ChevronDown className="hidden sm:block" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="wrap-anywhere">
              {email}
              <span className="block text-muted-foreground capitalize font-normal">
                {role}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/account">
                <UserRound />
                Account settings
              </Link>
            </DropdownMenuItem>
            <LogoutButton />
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
