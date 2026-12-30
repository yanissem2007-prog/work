import { z } from 'zod';

/** A link the site will render: http(s) only, so a stored `javascript:` URL can never run. */
export const webUrl = z
  .string()
  .url()
  .max(2000)
  .refine((url) => /^https?:\/\//i.test(url), 'Only http and https links are allowed');
