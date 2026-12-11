const STORAGE_KEY = "syncgrid-skip-rearrange-warning";

export function skipsRearrangeWarning(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function skipRearrangeWarning() {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch (error) {
    console.warn("Could not save the rearrange warning preference.", error);
  }
}
