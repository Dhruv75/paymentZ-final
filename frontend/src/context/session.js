/**
 * Tiny storage facade so token handling lives in exactly one module.
 * Swapping to httpOnly-cookie sessions later touches only this file
 * and the axios client.
 */
const TOKEN_KEY = "pz_token";
const USER_KEY = "pz_user";

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
};

export const saveSession = (token, user) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};
