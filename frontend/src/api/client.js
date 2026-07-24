import axios from "axios";
import { clearSession, getToken } from "../context/session";

/**
 * Single axios instance for the whole app.
 * - Request interceptor injects the JWT.
 * - Response interceptor centralizes 401 handling: one expired-session
 *   pathway instead of per-call checks scattered through components.
 */
const client = axios.create({
  baseURL: "/api/v1",
  timeout: 15000,
});

client.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const onAuthScreen = ["/signin", "/signup"].includes(window.location.pathname);
    if (status === 401 && !onAuthScreen) {
      clearSession();
      window.location.assign("/signin?expired=1");
    }
    return Promise.reject(error);
  }
);

/** Normalize any API/network error into a display-ready message. */
export function errorMessage(error) {
  const data = error.response?.data;
  if (data?.details?.length) return data.details.map((d) => d.message).join(" ");
  if (data?.message) return data.message;
  if (error.code === "ECONNABORTED") return "Request timed out. Please try again.";
  return "Something went wrong. Please try again.";
}

export default client;
