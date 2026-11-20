const exactHosts = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"]);
const suffixes = [".push.services.mozilla.com", ".push.apple.com", ".notify.windows.com"];

function normalizePushEndpoint(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const endpoint = new URL(value);
    if (endpoint.protocol !== "https:" || endpoint.port || endpoint.username || endpoint.password || endpoint.hash) return null;
    const approved = exactHosts.has(endpoint.hostname) || suffixes.some(suffix => endpoint.hostname.endsWith(suffix));
    return approved ? endpoint.href : null;
  } catch {
    return null;
  }
}

module.exports = { normalizePushEndpoint };
