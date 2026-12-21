import { useState } from 'react';

type Filter = 'actividades' | 'proyectos';
const prefix = 'sga_session_filter_';

export function clearSessionFilters(): void {
  sessionStorage.removeItem(prefix + 'actividades');
  sessionStorage.removeItem(prefix + 'proyectos');
}

export function useSessionFilter(filter: Filter): [boolean, (value: boolean) => void] {
  const key = prefix + filter;
  const [value, setValue] = useState(() => sessionStorage.getItem(key) === 'true');
  const update = (checked: boolean) => {
    if (checked) sessionStorage.setItem(key, 'true');
    else sessionStorage.removeItem(key);
    setValue(checked);
  };
  return [value, update];
}
