export type Capacity = 50 | 100 | null;

export function home(capacity?: Capacity) {
    const grams = capacity === 50 || capacity === 100 ? capacity : null;
    return {
        capacityGrams: grams,
        model: grams === 50 ? "Home 1.0" : grams === 100 ? "Home 2.0" : null,
        green: grams ? String(grams) : "",
    };
}

// Web Bluetooth IDs are local to the browser and origin. Never key by display name.
export function rememberedCapacity(id: string): Capacity {
    if (!id) return null;
    try {
        const value = localStorage.getItem("rw.capacity." + id);
        return value === "50" ? 50 : value === "100" ? 100 : null;
    } catch { return null }
}

export function rememberCapacity(id: string, value: Capacity) {
    if (!id) return false;
    try {
        if (value) localStorage.setItem("rw.capacity." + id, String(value));
        else localStorage.removeItem("rw.capacity." + id);
        return true;
    } catch { return false }
}
