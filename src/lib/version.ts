/**
 * Single source of truth for the app version shown on certificates and in
 * capsule metadata. Keep in sync with package.json (the server reads that
 * file directly at startup).
 */
export const APP_VERSION = '0.1.0';

/** Display label for the speech-to-text model, used on the certificate. */
export const ASR_MODEL_LABEL = 'sarvam saaras:v4';

/** Recording caps in seconds, per SPEC section 5. */
export const ASSENT_MAX_SECONDS = 15;
export const TEACHBACK_MAX_SECONDS = 30;
