export interface ErrorLogEntry {
  requestId: string;
  code: string;
  method: string;
  path: string;
  category: 'expected' | 'unexpected';
}

export interface Logger {
  error(entry: ErrorLogEntry): void;
}

export const consoleLogger: Logger = {
  error(entry) {
    console.error(JSON.stringify(entry));
  },
};
