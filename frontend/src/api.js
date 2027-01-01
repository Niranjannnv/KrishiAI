const API_BASE = import.meta.env.VITE_API_BASE || "";

/** Like fetch, but tells when the whole body has left the phone. fetch cannot do that. */
function sendWithProgress(url, { method, headers, body }, onSent) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onload = onSent;
    xhr.onload = () => resolve(new Response(xhr.response, { status: xhr.status, statusText: xhr.statusText }));
    xhr.onerror = () => reject(new Error("Could not reach the server. Please check your internet and try again."));
    xhr.send(body);
  });
}

export async function apiRequest(path, { token, method = "GET", body, isForm = false, onSent } = {}) {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (body && !isForm) headers["Content-Type"] = "application/json";

  const url = `${API_BASE}${path}`;
  const request = { method, headers, body: body ? (isForm ? body : JSON.stringify(body)) : undefined };
  const res = await (onSent ? sendWithProgress(url, request, onSent) : fetch(url, request));

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}
