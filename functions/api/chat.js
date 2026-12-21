// Cloudflare Pages Function: POST /api/chat
// 代理转发到原站 AI 后端，保持数据库一致
// Cloudflare Workers 运行在 Cloudflare 边缘网络，原站的 Cloudflare 保护不会挡住

const ORIGIN_URL = 'https://ji-xiaoliu-tongji-2612.mindsleft3.chatgpt.site';
const ORIGIN_API = `${ORIGIN_URL}/api/chat`;
const BROWSER_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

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

  // 只接受 POST
  if (context.request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: corsHeaders(),
    });
  }

  // 解析请求体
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

  // 代理到原站
  try {
    const upstream = await fetch(ORIGIN_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': BROWSER_UA,
        'Accept': 'application/json, text/plain, */*',
        'Origin': ORIGIN_URL,
        'Referer': `${ORIGIN_URL}/`,
        'CF-Connecting-IP': '', // Cloudflare Workers 不传自己的 IP
      },
      body: JSON.stringify(body),
    });

    const respBody = await upstream.arrayBuffer();
    return new Response(respBody, {
      status: upstream.status,
      headers: {
        ...corsHeaders(),
        'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
      },
    });
  } catch (err) {
    console.error('Proxy error:', err.message);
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
