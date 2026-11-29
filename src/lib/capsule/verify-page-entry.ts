/**
 * Entry point for the static verify page bundle.
 *
 * Exposes the verifier plus JSZip, which the in-page tamper demo needs to
 * rebuild a zip in memory. Keeping this as a separate entry means the app
 * itself never has to export a library handle it does not use.
 */

import JSZip from 'jszip';
import { verifyCapsule } from './verify';

export { verifyCapsule };
export const __JSZip = JSZip;