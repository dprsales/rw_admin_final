import React, { createContext, useContext, useMemo } from 'react';
import Cookies from 'js-cookie';
import { useLocation } from 'react-router-dom';
import {
  canWriteRoute,
  menuAccessFromCookie,
  menuWriteAccessFromCookie,
} from './roles';

type MenuWriteContextValue = {
  canWrite: boolean;
  menuPath: string;
};

const MenuWriteContext = createContext<MenuWriteContextValue>({
  canWrite: true,
  menuPath: '/',
});

function menuPathFromLocation(pathname: string): string {
  const first = String(pathname || '').split('/').filter(Boolean)[0];
  return first ? `/${first}` : '/';
}

export function MenuWriteProvider({
  children,
  forcePath,
}: {
  children: React.ReactNode;
  forcePath?: string;
}) {
  const location = useLocation();
  const value = useMemo(() => {
    const menuPath = forcePath || menuPathFromLocation(location.pathname);
    const role = Cookies.get('user_type');
    const menus = menuAccessFromCookie(Cookies.get('menu_access'));
    const writes = menuWriteAccessFromCookie(Cookies.get('menu_write_access'));
    return {
      menuPath,
      canWrite: canWriteRoute(role, menuPath, menus, writes),
    };
  }, [forcePath, location.pathname]);

  return (
    <MenuWriteContext.Provider value={value}>{children}</MenuWriteContext.Provider>
  );
}

/** True when this seat may Add / Edit / Delete / Save on the current (or given) screen. */
export function useCanWrite(path?: string): boolean {
  const ctx = useContext(MenuWriteContext);
  const location = useLocation();
  return useMemo(() => {
    if (!path) return ctx.canWrite;
    const role = Cookies.get('user_type');
    const menus = menuAccessFromCookie(Cookies.get('menu_access'));
    const writes = menuWriteAccessFromCookie(Cookies.get('menu_write_access'));
    const menuPath = path.startsWith('/')
      ? `/${path.split('/').filter(Boolean)[0]}`
      : menuPathFromLocation(location.pathname);
    return canWriteRoute(role, menuPath, menus, writes);
  }, [ctx.canWrite, path, location.pathname]);
}

/** Renders children only when the seat has Write on this screen. Use around Add / Edit / Delete / Save. */
export function WriteOnly({
  children,
  path,
}: {
  children: React.ReactNode;
  path?: string;
}) {
  const allowed = useCanWrite(path);
  if (!allowed) return null;
  return <>{children}</>;
}
