// Cloudflare Pages Function: POST /api/chat
// 代理转发到原站，自动管理 Cloudflare 挑战 cookie

const ORIGIN_URL = 'https://ji-xiaoliu-tongji-2612.mindsleft3.chatgpt.site';
const ORIGIN_API = `${ORIGIN_URL}/api/chat`;

// 全局 cookie 存储（Workers isolate 之间不共享，但单个 isolate 内有效）
let cachedCookie = null;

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
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: corsHeaders(),
    });
  }

  let body;
  try {
    body = await context.request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: corsHeaders(),
    });
  }

  if (!body?.campus || !Array.isArray(body?.messages)) {
    return new Response(JSON.stringify({ error: 'Missing campus or messages' }), {
      status: 400,
      headers: corsHeaders(),
    });
  }

  try {
    // Try with cached cookie first
    const upstream = await fetchWithCookie(ORIGIN_API, body);

    // Check if we got a CF challenge
    const text = await upstream.text();
    if (text.includes('Attention Required') || text.includes('challenge-platform') || text.includes('Just a moment')) {
      // Try without any cookies (sometimes fresh requests bypass)
      cachedCookie = null;
      const retry = await fetchWithCookie(ORIGIN_API, body);
      const retryText = await retry.text();

      if (retryText.includes('Attention Required') || retryText.includes('challenge-platform')) {
        return new Response(JSON.stringify({
          error: 'Origin CF challenge',
          hint: 'Worker cannot bypass Cloudflare JS challenge on origin',
        }), { status: 502, headers: corsHeaders() });
      }

      return new Response(retryText, {
        status: retry.status,
        headers: { ...corsHeaders(), 'Content-Type': retry.headers.get('Content-Type') || 'application/json' },
      });
    }

    return new Response(text, {
      status: upstream.status,
      headers: { ...corsHeaders(), 'Content-Type': upstream.headers.get('Content-Type') || 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Upstream error', detail: err.message }), {
      status: 502, headers: corsHeaders(),
    });
  }
}

async function fetchWithCookie(url, body) {
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/plain, */*',
    'Origin': ORIGIN_URL,
    'Referer': `${ORIGIN_URL}/`,
  };

  if (cachedCookie) {
    headers['Cookie'] = cachedCookie;
  }

  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  // Extract CF cookie from response
  const setCookie = resp.headers.get('set-cookie');
  if (setCookie) {
    const cfMatch = setCookie.match(/__cf_bm=[^;]+/);
    if (cfMatch) {
      cachedCookie = cfMatch[0];
    }
  }

  return resp;
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}
