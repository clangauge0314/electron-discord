export const isElectron = (): boolean => {
  if (typeof window !== "undefined" && (window as any).electronAPI) {
    return true;
  }

  if (
    typeof navigator !== "undefined" &&
    navigator.userAgent.toLowerCase().includes("electron")
  ) {
    return true;
  }

  return false;
};
