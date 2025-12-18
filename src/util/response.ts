export interface Response<T> {
  success: boolean;
  data: T | null;
  message: string;
  meta?: any;
}

interface ErrorResponse<T> {
  success: boolean;
  error: T | null;
  message: string;
}

export function success<T>(data: T, message: string, meta?: any): Response<T> {
  const response: Response<T> = {
    success: true,
    data,
    message,
  };

  if (meta) {
    response.meta = meta;
  }

  return response;
}

export function error(message: string, err?: any): ErrorResponse<null> {
  return {
    success: false,
    error: err ? err : null,
    message,
  };
}
