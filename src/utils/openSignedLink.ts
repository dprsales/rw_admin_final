import { toast } from 'react-toastify';
import { http } from '../api/http';

/**
 * Opens a private file (resume) in a new tab through a short-lived signed link.
 * The tab is opened first, on the click, so the browser does not block it as a popup;
 * the link is filled in once the API returns it.
 */
export async function openSignedLink(getLink: () => Promise<{ url: string }>) {
  const tab = window.open('', '_blank');
  if (tab) {
    tab.opener = null;
    tab.document.title = 'Opening file...';
  }
  try {
    const { url: raw } = await getLink();
    // The API returns a path on itself; open it on the same API this admin talks to.
    const url = raw.startsWith('/') ? `${String(http.defaults.baseURL || '').replace(/\/$/, '')}${raw}` : raw;
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch {
    tab?.close();
    toast.error('Could not open the file. Please try again.');
  }
}
