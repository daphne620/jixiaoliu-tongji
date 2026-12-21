// Cloudflare Pages Function: POST /api/chat
const ORIGIN_URL = 'https://ji-xiaoliu-tongji-2612.mindsleft3.chatgpt.site';
const ORIGIN_API = `${ORIGIN_URL}/api/chat`;

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }
  if (context.request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), { status: 405, headers: corsHeaders() });
  }
  let body;
  try { body = await context.request.json(); } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers: corsHeaders() });
  }
  if (!body?.campus || !Array.isArray(body?.messages)) {
    return new Response(JSON.stringify({ error: 'Missing campus or messages' }), { status: 400, headers: corsHeaders() });
  }
  try {
    const upstream = await fetch(ORIGIN_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/plain, */*',
        'Origin': ORIGIN_URL,
        'Referer': ORIGIN_URL + '/',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
      },
      body: JSON.stringify(body),
    });
    const text = await upstream.text();
    if (text.includes('Attention Required') || text.includes('challenge-platform')) {
      return new Response(JSON.stringify({ error: 'Origin CF challenge blocked Worker' }), { status: 502, headers: corsHeaders() });
    }
    return new Response(text, {
      status: upstream.status,
      headers: { ...corsHeaders(), 'Content-Type': upstream.headers.get('Content-Type') || 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Upstream error', detail: err.message }), { status: 502, headers: corsHeaders() });
  }
}
function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}
