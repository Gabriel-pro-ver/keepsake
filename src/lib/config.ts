// Set VITE_SUPPORT_EMAIL (in Cloudflare build variables) to show a contact address on the Privacy page.
export const SUPPORT_EMAIL: string = (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) ?? ''
