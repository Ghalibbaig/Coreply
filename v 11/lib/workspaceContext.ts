const ACTIVE_WORKSPACE_KEY = 'coreply.activeWorkspaceId';

/**
 * Persist the currently active workspace so API clients can send x-workspace-id.
 */
export function setActiveWorkspaceId(workspaceId: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  if (!workspaceId) {
    localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
    return;
  }
  localStorage.setItem(ACTIVE_WORKSPACE_KEY, workspaceId);
}

/**
 * Reads the active workspace id selected in the dashboard.
 */
export function getActiveWorkspaceId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACTIVE_WORKSPACE_KEY);
}
