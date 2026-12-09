/** Un reintento tras una respuesta perdida debe conservar su requestId. */
export function nextDownloadRequestId(
  current: string | null,
  fresh: () => string,
): { requestId: string; reused: boolean } {
  if (current) return { requestId: current, reused: true }
  return { requestId: fresh(), reused: false }
}
