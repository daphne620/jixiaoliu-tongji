// DEBUG 端点：测试 Cloudflare Worker 到原站的连通性
export async function onRequest() {
  const origin = 'https://ji-xiaoliu-tongji-2612.mindsleft3.chatgpt.site';
  const apiUrl = `${origin}/api/chat`;
  const reqBody = JSON.stringify({campus:'jiading',messages:[{role:'user',content:'test'}]});

  try {
    // Test 1: POST to API (like our real use case)
    const r1 = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/plain, */*',
      },
      body: reqBody,
    });
    const t1 = await r1.text();

    // Test 2: GET homepage  
    const r2 = await fetch(origin + '/');
    const t2 = await r2.text();

    // Test 3: GET /api/chat (no body, just headers)
    const r3 = await fetch(apiUrl);
    const t3 = await r3.text();

    return new Response(JSON.stringify({
      worker_ip_info: 'Running on Cloudflare Pages Function edge network',
      post_to_api: {
        status: r1.status,
        content_type: r1.headers.get('content-type'),
        body_preview: t1.slice(0, 300),
        is_challenge: t1.includes('Attention Required') || t1.includes('challenge-platform') || t1.includes('Just a moment'),
      },
      get_homepage: {
        status: r2.status,
        content_type: r2.headers.get('content-type'),
        length: t2.length,
        is_challenge: t2.includes('Attention Required') || t2.includes('challenge-platform') || t2.includes('Just a moment'),
        title_match: t2.includes('济小六') || t2.includes('Tongji'),
      },
      get_api: {
        status: r3.status,
        content_type: r3.headers.get('content-type'),
        body_preview: t3.slice(0, 200),
      },
    }, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch(e) {
    return new Response(JSON.stringify({error: e.message, name: e.name}), {status: 500});
  }
}
