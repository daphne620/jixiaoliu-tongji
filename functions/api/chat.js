// Cloudflare Pages Function: POST /api/chat
// 代理转发到原站 AI 后端，绕过 Cloudflare 挑战

const ORIGIN_URL = 'https://ji-xiaoliu-tongji-2612.mindsleft3.chatgpt.site';
const ORIGIN_API = `${ORIGIN_URL}/api/chat`;

export async function onRequest(context) {
  // CORS preflight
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

  // 代理到原站 —— Cloudflare Worker 身份发请求可绕过 Cloudflare 挑战
  try {
    const upstream = await fetch(ORIGIN_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/plain, */*',
        'Origin': ORIGIN_URL,
        'Referer': `${ORIGIN_URL}/`,
        'sec-ch-ua': '"Chromium";v="120", "Not:A-Brand";v="8"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"macOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
      },
      body: JSON.stringify(body),
      cf: {
        scrapeShield: false,
        polish: false,
      },
    });

    const text = await upstream.text();

    // 检查是否被 Cloudflare 挑战拦截（返回 HTML）
    if (upstream.headers.get('content-type')?.includes('text/html') ||
        text.includes('Attention Required') ||
        text.includes('challenge-platform')) {

      // 尝试备用方案：不设 Origin/Referer（有些站对无 Origin 放行）
      const retry = await fetch(ORIGIN_API, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json, text/plain, */*',
        },
        body: JSON.stringify(body),
        cf: { scrapeShield: false },
      });

      const retryText = await retry.text();

      if (retry.headers.get('content-type')?.includes('text/html') ||
          retryText.includes('Attention Required')) {
        return new Response(JSON.stringify({
          error: 'Upstream CF challenge blocked both attempts',
          detail: 'Cloudflare challenge protection on origin site'
        }), {
          status: 502,
          headers: corsHeaders(),
        });
      }

      return new Response(retryText, {
        status: retry.status,
        headers: {
          ...corsHeaders(),
          'Content-Type': retry.headers.get('Content-Type') || 'application/json',
        },
      });
    }

    return new Response(text, {
      status: upstream.status,
      headers: {
        ...corsHeaders(),
        'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Upstream unavailable', detail: err.message }), {
      status: 502,
      headers: corsHeaders(),
    });
  }
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}
