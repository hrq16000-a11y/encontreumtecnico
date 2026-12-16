import "@testing-library/jest-dom/vitest";

// Node-only script tests do not have a DOM; browsers retain the same mocks.
if (typeof window !== "undefined") {
  if (!window.localStorage) {
    const createMemoryStorage = (): Storage => {
      const values = new Map<string, string>();
      return {
        get length() {
          return values.size;
        },
        clear: () => values.clear(),
        getItem: (key: string) => values.get(key) ?? null,
        key: (index: number) => [...values.keys()][index] ?? null,
        removeItem: (key: string) => {
          values.delete(key);
        },
        setItem: (key: string, value: string) => {
          values.set(key, String(value));
        },
      };
    };
    const localStorageMemory = createMemoryStorage();
    const sessionStorageMemory = createMemoryStorage();

    Object.defineProperties(window, {
      localStorage: { configurable: true, value: localStorageMemory },
      sessionStorage: { configurable: true, value: sessionStorageMemory },
    });
    Object.defineProperties(globalThis, {
      localStorage: { configurable: true, value: localStorageMemory },
      sessionStorage: { configurable: true, value: sessionStorageMemory },
    });
  }
  if (typeof globalThis.localStorage === "undefined" && window.localStorage) {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: window.localStorage,
    });
  }
  if (typeof globalThis.sessionStorage === "undefined" && window.sessionStorage) {
    Object.defineProperty(globalThis, "sessionStorage", {
      configurable: true,
      value: window.sessionStorage,
    });
  }

  Object.defineProperty(window, "scrollTo", {
    writable: true,
    value: () => {},
  });

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => {},
    }),
  });
}
