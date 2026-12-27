// The login token is kept in sessionStorage, so it is gone when the tab is closed.
const KEY = "e-invigilator-token";

export const getToken = () => sessionStorage.getItem(KEY);
export const saveToken = (token) => sessionStorage.setItem(KEY, token);
export const clearToken = () => sessionStorage.removeItem(KEY);
