import { describe, it, expect, afterEach } from 'vitest';
import { AxiosError, type AxiosResponse } from 'axios';
import i18n from '../i18n';
import { toApiError } from './normalizeApiError';

const failure = (status: number, code: string, message: string): AxiosError => {
  const err = new AxiosError('Request failed');
  err.response = { status, data: { success: false, error: { code, message } } } as AxiosResponse;
  return err;
};

describe('toApiError', () => {
  it('translates known codes in the active language', async () => {
    expect(toApiError(failure(409, 'LAST_ADMIN', 'x')).message).toBe('The hospital must keep at least one active admin.');
    await i18n.changeLanguage('ar');
    expect(toApiError(failure(404, 'NOT_FOUND', 'x')).message).toBe('العنصر المطلوب غير موجود.');
    expect(toApiError(failure(413, 'EXPORT_TOO_LARGE', 'x')).message).toContain('10000');
  });

  it('keeps the server detail for validation errors and conflicts', async () => {
    await i18n.changeLanguage('en');
    expect(toApiError(failure(400, 'VALIDATION_ERROR', 'name is required')).message).toBe('name is required');
    expect(toApiError(failure(409, 'CONFLICT', 'Bed already taken')).message).toBe('Bed already taken');
  });
});

describe('toApiError outside English', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('leads a validation failure with the translated sentence and keeps the server detail', async () => {
    await i18n.changeLanguage('ar');
    const error = new AxiosError('Request failed');
    error.response = {
      status: 400,
      data: { error: { code: 'VALIDATION_ERROR', message: 'body.age: age must be positive' } },
    } as AxiosResponse;
    const message = toApiError(error).message;
    expect(message).toContain(i18n.t('errors.codes.VALIDATION_ERROR'));
    expect(message).toContain('age must be positive');
  });
});

describe('toApiError business-rule codes', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it.each([
    [409, 'APPOINTMENT_CONFLICT', 'لدى الطبيب موعد آخر في هذا الوقت.'],
    [409, 'WARD_NAME_TAKEN', 'يوجد قسم بهذا الاسم.'],
    [400, 'LIMITS_ORDER', 'يجب أن تكون الحدود مرتبة تصاعديًا.'],
  ])('shows %i %s in Arabic with no English server text', async (status, code, sentence) => {
    await i18n.changeLanguage('ar');
    expect(toApiError(failure(status, code, 'English server text')).message).toBe(sentence);
  });
});
