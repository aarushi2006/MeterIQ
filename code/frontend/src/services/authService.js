
import { apiClient, ApiError } from "./api";
import {
  clearSession,
  getSession,
  saveSession,
  updateSessionUser,
} from "./session";

export const authService = {
  getSession,

  getCurrentUser() {
    return getSession()?.user || null;
  },

  getToken() {
    return getSession()?.token || null;
  },

  async login(email, password, rememberMe = true, signal) {
    const response = await apiClient("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
      signal,
    });

    signal?.throwIfAborted();
    if (!response?.token || !response?.user) {
      throw new ApiError("The server returned an invalid login response.", 500);
    }

    saveSession(
      { token: response.token, user: response.user },
      rememberMe
    );

    return response.user;
  },

  async validateSession(signal) {
    const session = getSession();

    if (!session?.token) return null;

    try {
      const response = await apiClient("/auth/me", { signal });
      if (signal?.aborted || this.getToken() !== session.token || !response?.user) return null;
      return updateSessionUser(response.user)?.user || null;
    } catch (error) {
      if (signal?.aborted || this.getToken() !== session.token) return null;
      if (error.status === 401 || error.status === 403) {
        clearSession();
        return null;
      }

      // Keep storage for a retry, but never render an unverified account.
      throw error;
    }
  },

  async getUsers() {
    const response = await apiClient("/auth/users");

    return response?.users || [];
  },

  async createUser({ fullName, email, password, role }) {
    return apiClient("/auth/users", {
      method: "POST",
      body: JSON.stringify({
        fullName,
        email,
        password,
        role,
      }),
    });
  },

  async updateUser(id, updates) {
    if (!id) {
      throw new ApiError("A valid user ID is required.", 400);
    }

    return apiClient(`/auth/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    });
  },

  async resetPassword(id, newPassword, currentPassword) {
    return apiClient(`/auth/users/${encodeURIComponent(id)}/password`, {
      method: "PUT",
      body: JSON.stringify({ newPassword, currentPassword }),
    });
  },

  async logout() {
    const request = this.getToken() ? apiClient("/auth/logout", { method: "POST" }) : null;
    clearSession();
    try {
      await request;
    } catch {
      // The local session has already ended.
    }
  },

  isAdmin(user = this.getCurrentUser()) {
    return user?.role === "admin";
  },

  isSupervisor(user = this.getCurrentUser()) {
    return ["supervisor", "admin"].includes(user?.role);
  },

  hasRole(role, user = this.getCurrentUser()) {
    if (!user) return false;

    return user.role === role || user.role === "admin";
  },
};
