/**
 * Single download helper.
 *
 * The capsule zip and the standalone certificate both need the same
 * create-anchor / click / revoke dance. One implementation, used everywhere,
 * so the object URL is always revoked exactly once.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    URL.revokeObjectURL(url);
  }
}
