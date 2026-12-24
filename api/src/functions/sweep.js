/* Nightly tidy (03:20): deletes records whose time is up. See "deleting on time" in lib/handlers.js.
   A Static Web App's built-in API only answers web requests, so this timer needs BMF's own Functions app (UK South). It is
   registered only when FAB_TIMER is "on", so the same code still runs in the built-in API; there, an administrator uses
   POST /api/staff/tidy instead.
     FAB_KEEP_DAYS  days to keep a child's records after they last used the app (365 = 12 months). Unset: never deletes.
     FAB_TIMER      "on" in the Functions app only */
'use strict';
const { app } = require('@azure/functions');
const { sweep } = require('../lib/handlers');
const { getStore } = require('../lib/store');

if(String(process.env.FAB_TIMER || '').toLowerCase() === 'on') app.timer('nightly-tidy', {
  schedule:'0 20 3 * * *',
  handler:async (timer, context) => {
    const store = getStore(); await store.ready(); const r = await sweep(store, { really:true });
    context.log('Nightly tidy: ' + (r.on ? r.erased + ' erased, ' + r.soon.length + ' due within 30 days' + (r.stopped ? '. ' + r.stopped : '') : 'off, FAB_KEEP_DAYS is not set'));
  }
});
