const STORAGE_KEY = 'figbricks_my_orders';
const MAX_SAVED_ORDERS = 30;
export const MY_ORDERS_UPDATED_EVENT = 'figbricks-orders-updated';

export function getSavedOrderIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
  } catch {
    return [];
  }
}

function persistOrderIds(ids: string[]): string[] {
  if (typeof window === 'undefined') return ids;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    window.dispatchEvent(new CustomEvent(MY_ORDERS_UPDATED_EVENT, { detail: ids.length }));
  } catch (err) {
    console.error('Failed to save orders to localStorage:', err);
  }
  return ids;
}

export function saveOrderId(orderId: string): string[] {
  const cleanId = orderId.trim();
  if (!cleanId) return getSavedOrderIds();
  const current = getSavedOrderIds().filter((id) => id !== cleanId);
  const next = [cleanId, ...current].slice(0, MAX_SAVED_ORDERS);
  return persistOrderIds(next);
}

export function removeSavedOrderId(orderId: string): string[] {
  const next = getSavedOrderIds().filter((id) => id !== orderId);
  return persistOrderIds(next);
}
