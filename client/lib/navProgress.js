// Starts the top progress bar for navigations done in code (router.push) rather than link clicks
export const startProgress = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('kashe:navstart')); };
