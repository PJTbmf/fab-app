/* Azure Functions entry (Node, v4 programming model). Each route in lib/handlers.js becomes one HTTP function under /api.
   Settings (Azure portal → the Static Web App → Environment variables, never in this public code):
     FAB_STORAGE            the storage account's connection string (UK South)
     ALLOW_ONLY_TEST_CODES  "true" until BMF signs off the DPIA and privacy notice
     STAFF_DOMAIN           bemorefab.co.uk */
'use strict';
const { app } = require('@azure/functions');
const { ROUTES } = require('../lib/handlers');
const { getStore } = require('../lib/store');

let readyP = null;
const ready = () => (readyP = readyP || getStore().ready());

ROUTES.forEach(([method, route, fn]) => {
  app.http(method.toLowerCase() + '-' + route.replace(/[{}]/g, '').replace(/\//g, '-'), {
    methods:[method], authLevel:'anonymous', route,
    handler:async (request, context) => {
      try{
        await ready();
        const headers = {}; request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
        let body = null; if(method !== 'GET' && method !== 'DELETE'){ const txt = await request.text(); if(txt.length > 120000) return { status:413, jsonBody:{ error:'Too big.' } }; try{ body = txt ? JSON.parse(txt) : null; }catch(e){ return { status:400, jsonBody:{ error:'That was not readable.' } }; } }
        const query = {}; request.query.forEach((v, k) => { query[k] = v; });
        const r = await fn(getStore(), { method, route, params:request.params || {}, query, body, headers });
        return { status:r.status, jsonBody:r.body, headers:{ 'Cache-Control':'no-store' } };
      }catch(e){ context.error(e); return { status:500, jsonBody:{ error:'Something went wrong. Nothing was lost on this device.' } }; }
    }
  });
});
