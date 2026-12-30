import { isAxiosError } from 'axios';
import i18n from '../i18n';
import { ApiError } from './apiError';

/** What the API sends on failure: `{ success:false, error:{ code, message, details? } }` (older routes: flat `code` / `message` / string `error`). */
interface ApiErrorBody {
  code?: string;
  message?: string;
  error?: string | { code?: string; message?: string; details?: unknown };
}

// 403 answers that the login page reacts to: keep the server's own reason instead of the generic "forbidden".
const ACCOUNT_CODES = new Set(['ACCOUNT_PENDING', 'ACCOUNT_DISABLED', 'EMAIL_NOT_VERIFIED']);

// Generic codes whose server message carries the useful detail (which field, which rule): keep it, the locale text is the fallback.
const DETAIL_CODES = new Set(['VALIDATION_ERROR', 'CONFLICT']);

const HTTP_SERVER_ERROR = 500;
const HTTP_FORBIDDEN = 403;

// Server validation text is "body.age: age must be …; body.name: …": drop the request-part prefix and repeated field names.
export const readableValidation = (message: string): string =>
  message
    .split('; ')
    .map((part) => {
      const match = /^(?:body|query|params)\.([\w.]+): (.*)$/.exec(part);
      if (!match) return part;
      const [, path, text] = match;
      const field = path.split('.').pop() ?? path;
      return text.toLowerCase().includes(field.toLowerCase()) ? text : `${field}: ${text}`;
    })
    .join('; ');

/** Turns anything thrown by axios into an ApiError. */
export const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) return error;
  if (!isAxiosError<ApiErrorBody>(error)) {
    return new ApiError(error instanceof Error ? error.message : String(error));
  }

  const status = error.response?.status;
  const body = error.response?.data;
  const nested = typeof body?.error === 'object' && body.error !== null ? body.error : undefined;
  const code = nested?.code ?? body?.code;
  const serverMessage = nested?.message ?? body?.message ?? (typeof body?.error === 'string' ? body.error : undefined);

  // Codes with a locale entry are translated; the rest keep the server's message (validation details...).
  const translated = code && i18n.exists(`errors.codes.${code}`) ? i18n.t(`errors.codes.${code}`) : undefined;

  if (status === HTTP_FORBIDDEN) {
    const keep = code !== undefined && ACCOUNT_CODES.has(code);
    return new ApiError(keep ? translated || serverMessage || '' : i18n.t('errors.forbidden'), { code, status });
  }
  if (status !== undefined && status >= HTTP_SERVER_ERROR) {
    return new ApiError(i18n.t('errors.server'), { code, status });
  }
  const preferServer = code !== undefined && DETAIL_CODES.has(code);
  const detail = serverMessage && readableValidation(serverMessage);
  // Outside English the server text alone is unreadable for many users: lead with the translated sentence and
  // keep the detail (bidi-isolated) so nobody loses which field or rule it was.
  const both = i18n.language !== 'en' && translated && detail ? `${translated} (\u2068${detail}\u2069)` : detail || translated;
  const text = preferServer ? both : translated || detail;
  return new ApiError(text || error.message, { code, status });
};
