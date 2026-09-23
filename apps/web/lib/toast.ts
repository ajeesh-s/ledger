export interface ToastOptions {
  title: string;
  message?: string;
  color?: "teal" | "red" | "blue" | "gray" | "amber";
}

type ToastListener = (options: ToastOptions) => void;
const listeners = new Set<ToastListener>();

export const toast = {
  show: (options: ToastOptions) => {
    listeners.forEach((listener) => listener(options));
  },
  success: (title: string, message?: string) => {
    listeners.forEach((listener) => listener(message ? { title, message, color: "teal" } : { title, color: "teal" }));
  },
  error: (title: string, message?: string) => {
    listeners.forEach((listener) => listener(message ? { title, message, color: "red" } : { title, color: "red" }));
  },
  info: (title: string, message?: string) => {
    listeners.forEach((listener) => listener(message ? { title, message, color: "blue" } : { title, color: "blue" }));
  },
  subscribe: (listener: ToastListener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
