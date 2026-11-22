import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tsImport } from 'tsx/esm/api';
const { createRequestCache, RequestCapacityError } = await tsImport('../server/requestCache.ts',import.meta.url);
const { default: handler } = await tsImport('../api/contractor-weather.ts',import.meta.url);

test('weather cache deduplicates requests and bounds pending upstream work',async()=>{
  let resolve;let calls=0;
  const cache=createRequestCache(async()=>{calls++;return new Promise(r=>{resolve=r;});},{maxPending:1});
  const one=cache.get('same'); const two=cache.get('same');
  await Promise.resolve();
  await assert.rejects(cache.get('different'),RequestCapacityError);
  resolve('weather');
  assert.deepEqual(await Promise.all([one,two]),['weather','weather']);
  assert.equal(calls,1);assert.equal(cache.inFlight,0);
});
test('weather cache expires entries, evicts the least recently used and recovers from errors',async()=>{
  let time=0;let calls=0;
  const cache=createRequestCache(async key=>{calls++;if(key==='bad')throw new Error('offline');return key;},{maxEntries:2,ttlMs:10,now:()=>time});
  await cache.get('a');await cache.get('b');await cache.get('a');await cache.get('c');
  assert.equal(cache.size,2);await cache.get('b');assert.equal(calls,4);
  time=11;await cache.get('c');assert.equal(cache.size,1);
  await assert.rejects(cache.get('bad'),/offline/);assert.equal(cache.inFlight,0);
});
test('Vercel weather function responds as JSON and awaits the shared middleware',async()=>{
  const response=()=>({statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;},end(value){this.body=JSON.parse(value);}});
  const missing=response();await handler({method:'GET',url:'/api/contractor-weather'},missing);
  assert.equal(missing.statusCode,400);assert.match(missing.body.error,/dirección/);
  const unsupported=response();await handler({method:'POST',url:'/api/contractor-weather'},unsupported);
  assert.equal(unsupported.statusCode,405);assert.equal(unsupported.headers.Allow,'GET');
  const malformed=response();await handler({method:'GET',url:'http://['},malformed);
  assert.equal(malformed.statusCode,400);assert.match(malformed.body.error,/URL/);
});

test('Vercel weather function awaits geocoding and current conditions in development', async t => {
  const previous = { NODE_ENV: process.env.NODE_ENV, WEATHERAPI_API_KEY: process.env.WEATHERAPI_API_KEY };
  process.env.NODE_ENV = 'development';
  delete process.env.WEATHERAPI_API_KEY;
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const requests = [];
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input);
    requests.push(url);
    await Promise.resolve();
    if (url.hostname === 'geocoding-api.open-meteo.com' && url.pathname === '/v1/search') {
      return Response.json({ results: [{ latitude: 36, longitude: -94, name: 'Test', admin1: 'Arkansas' }] });
    }
    if (url.hostname === 'api.open-meteo.com' && url.pathname === '/v1/forecast') {
      return Response.json({ current: { temperature_2m: 72, weather_code: 0, is_day: 1 } });
    }
    throw new Error('Unexpected weather test request');
  });

  const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(value) { this.body = JSON.parse(value); } };
  await handler({ method: 'GET', url: '/api/contractor-weather?address=123%20Test%20St%2C%20Test%2C%20AR%2072701' }, res);
  assert.deepEqual(requests.map(url => url.hostname), ['geocoding-api.open-meteo.com', 'api.open-meteo.com']);
  assert.equal(requests[0].searchParams.get('name'), '72701');
  assert.equal(requests[1].searchParams.get('latitude'), '36');
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.provider, 'Open-Meteo');
  assert.equal(res.body.temperature, 72);
  assert.match(res.headers['Cache-Control'], /private/);
});
