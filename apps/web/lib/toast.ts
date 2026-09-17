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
  subscribe: (listener: ToastListener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
