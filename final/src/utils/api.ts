export async function safeFetchJson<T = Record<string, unknown>>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(input, init);
  const contentType = res.headers.get('content-type') || '';
  const rawText = await res.text();

  if (!contentType.includes('application/json')) {
    const snippet = rawText.trim().slice(0, 80);
    if (res.status >= 500 || snippet.startsWith('The page') || snippet.startsWith('<')) {
      throw new Error(
        'Server is restarting or temporarily unavailable. Please wait a moment and retry.'
      );
    }
    throw new Error(snippet || `Unexpected server response (${res.status})`);
  }

  let parsed: T & { success?: boolean; error?: string; message?: string };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Received malformed JSON response from server.');
  }

  if (!res.ok || parsed?.success === false) {
    throw new Error(parsed?.error || parsed?.message || `Request failed (${res.status})`);
  }

  return parsed;
}
