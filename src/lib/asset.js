// Every runtime asset URL goes through here so the GitHub Pages base path
// (/artstronomy-2026/) is always respected. Never hard-code a leading "/".
export const asset = (path) => `${import.meta.env.BASE_URL}${String(path).replace(/^\/+/, '')}`;
