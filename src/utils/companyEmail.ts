export const COMPANY_DOMAIN = '@rajivwilliams.com';

/** "sufiyan" becomes sufiyan@rajivwilliams.com. An address typed with its own @ is left alone. */
export function fullEmail(typed: string): string {
  const value = typed.trim().toLowerCase();
  return !value || value.includes('@') ? value : `${value}${COMPANY_DOMAIN}`;
}
