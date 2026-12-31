import Cookies from 'js-cookie';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { getHiddenMenus, saveHiddenMenus } from '../../api/services';

/** Until the saved list arrives (or if it cannot), keep the confidential screen tucked away. */
const START = ['/projections'];

/** Menus this person tucked into the sidebar's Hidden section. Saved to their account. */
export function useHiddenMenus() {
  const queryClient = useQueryClient();
  // Named per person: another sign-in on this browser must not get the last person's list.
  const KEY = ['my-menus', Cookies.get('user_name'), Cookies.get('user_type')];
  const { data } = useQuery({ queryKey: KEY, queryFn: getHiddenMenus, staleTime: 5 * 60 * 1000 });
  const save = useMutation({
    mutationFn: saveHiddenMenus,
    // One at a time, in click order, so the last click is what stays saved.
    scope: { id: 'my-menus' },
    onError: () => {
      toast.error('Menu change not saved. Try again.');
      queryClient.invalidateQueries({ queryKey: KEY });
    },
  });
  const hidden = data || START;
  return {
    hidden,
    /** False until the saved list is known, so a click can never overwrite it with the default. */
    ready: Boolean(data),
    toggle: (route: string) => {
      const now = queryClient.getQueryData<string[]>(KEY) || hidden;
      const next = now.includes(route) ? now.filter((r) => r !== route) : [...now, route];
      queryClient.setQueryData(KEY, next);
      save.mutate(next);
    },
  };
}
