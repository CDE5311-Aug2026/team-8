import test from 'node:test';
import assert from 'node:assert/strict';
import {isFullBleed, startEmbedReport} from '../src/embedReport.ts';

test('embed report does nothing when the app is opened on its own', () => {
 let posted = 0;
 const win = {setInterval: () => { throw new Error('should not start'); }, addEventListener: () => { throw new Error('should not listen'); }, postMessage: () => { posted++; }} as unknown as Window;
 (win as unknown as {parent: Window}).parent = win;
 startEmbedReport(win);
 assert.equal(posted, 0);
});

test('main starts the embed report before rendering', async () => {
 const {readFileSync} = await import('node:fs');
 const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
 assert.ok(main.indexOf('startEmbedReport();') > -1 && main.indexOf('startEmbedReport();') < main.indexOf('createRoot('));
});

test('only edge-to-edge bands set the status bar colour, not inset cards', () => {
 assert.equal(isFullBleed(402, 402), true);
 assert.equal(isFullBleed(370, 402), false);
});
