export const config = {
  runtime: 'edge',
};

const ANM_URL = 'https://www.meteoromania.ro/wp-json/meteoapi/v2/starea-vremii';

export default async function handler() {
  try {
    const upstream = await fetch(ANM_URL, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; merglamunte/1.0)',
      },
    });

    const body = await upstream.text();
    const isJson = (upstream.headers.get('content-type') || '').includes('application/json')
      || body.trim().startsWith('{');

    if (!upstream.ok || !isJson) {
      return new Response(JSON.stringify({ error: 'ANM upstream failed' }), {
        status: 502,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'ANM proxy failed' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }
}
