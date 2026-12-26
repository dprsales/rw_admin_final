import axios from "axios";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import { currentDeskTag } from "../utils/deskTag";
import { isServerAway, noteServerBack, retryDelay, showServerAway } from "./serverAway";

const apiBase =
  (import.meta as any).env?.VITE_API_BASE_URL ||
  "https://api.rajivwilliams.com";

declare module "axios" {
  interface AxiosRequestConfig {
    /** The page shows its own message when this request fails, so no pop-up. */
    quiet?: boolean;
    /** How many times this read was tried again while the server was away. */
    awayTries?: number;
  }
}

export const http = axios.create({
  baseURL: String(apiBase).replace(/\/$/, ""),
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json, text/plain, */*",
  },
}); 

http.interceptors.request.use((config) => {
  const token = Cookies.get("access_token");  
  if (token) {    
    config.headers.Authorization = `Bearer ${token}`;
  }

  // M4: which desk / tab this action came from, stamped on timeline entries by the API.
  const desk = currentDeskTag();
  if (desk) config.headers["X-RW-Desk"] = desk;

  if (config.data instanceof FormData) {
    config.headers.delete("Content-Type");
  }

  return config;
});

http.interceptors.response.use(
  function (response) {
    noteServerBack();
    // Working on a lead with no owner makes you its owner (admin panel only; the API decides).
    if (response.data?.autoAssigned) toast.info("This lead had no owner, so it is now assigned to you.");
    return response;
  },
  async function (err) {
    if (isServerAway(err)) {
      // Reading is safe to try again. Saving is not: it may have gone through the first time.
      const delay = retryDelay(err.config);
      if (delay !== null) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        return http.request({ ...err.config, awayTries: (err.config.awayTries || 0) + 1 });
      }
      if (!err.config?.quiet) showServerAway(err.config?.method);
    } else if (err.response && err.response.status === 401) {
      Cookies.remove("access_token");
      localStorage.clear();
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);
