import {test} from 'node:test';
import assert from 'node:assert/strict';
import {candidateLines,validFarmLine,pickFarmLine,farmLineSchema,farmLineInstructions} from '../shared/farmLine.ts';
import {safeIndex} from '../api/farmLine.ts';
import {sampleProfile,blankProfile} from '../shared/branding.ts';
const first='Care for the soil, grow with the seasons, and keep good food close to home.';
test('first candidate is the first philosophy sentence',()=>{
 const c=candidateLines(sampleProfile);
 assert.equal(c[0].text,first);assert.equal(c[0].source,'philosophy');
});
test('candidates are split, trimmed, 3-90 chars, philosophy first',()=>{
 const c=candidateLines({...blankProfile,philosophy:'Short one.  Hi. '+'x'.repeat(95)+'.',story:'We grow honey! Do you like it?'});
 assert.deepEqual(c.map(x=>x.text),['Short one.','Hi.','We grow honey!','Do you like it?']);
 assert.deepEqual(c.map(x=>x.source),['philosophy','philosophy','story','story']);
 assert.ok(c.every(x=>x.text.length>=3&&x.text.length<=90));
});
test('a reworded line is rejected, an exact one accepted',()=>{
 assert.equal(validFarmLine(sampleProfile,'We care for the soil.'),false);
 assert.equal(validFarmLine(sampleProfile,first),true);
 assert.equal(validFarmLine(sampleProfile,first.slice(0,-1)),false);
});
test('no candidates gives null',()=>{assert.equal(pickFarmLine(blankProfile),null);});
test('pick uses a valid choice, else falls back to 0',()=>{
 const p={...blankProfile,philosophy:'First line here. Second line here.'};
 assert.equal(pickFarmLine(p,1)?.text,'Second line here.');
 for(const bad of [5,-1,1.5,NaN,undefined])assert.equal(pickFarmLine(p,bad)?.text,'First line here.');
});
test('schema and instructions',()=>{
 assert.equal(farmLineSchema.properties.index.type,'integer');
 assert.match(farmLineInstructions,/never rewrite/i);
});
test('endpoint validates the model index',()=>{
 const p={...blankProfile,philosophy:'First line here. Second line here.'};
 assert.equal(safeIndex(p,'{"index":1}'),1);
 for(const raw of ['{"index":9}','{"index":-1}','{"index":"1"}','nope','{}','null'])assert.equal(safeIndex(p,raw),0);
 assert.equal(safeIndex(blankProfile,'{"index":0}'),null);
});
test('splitting respects abbreviations, decimals, quotes and missing terminators',()=>{
 const t=(philosophy:string)=>candidateLines({...blankProfile,philosophy}).map(x=>x.text);
 assert.deepEqual(t('Dr. Tan taught us. We listen.'),['Dr. Tan taught us.','We listen.']);
 assert.deepEqual(t('We farm 2.5 acres. It is small.'),['We farm 2.5 acres.','It is small.']);
 assert.deepEqual(t('Mt. Faber is near, e.g. the hill. Done here.'),['Mt. Faber is near, e.g. the hill.','Done here.']);
 assert.deepEqual(t('He said "grow slowly." Then we did.'),['He said "grow slowly."','Then we did.']);
 assert.deepEqual(t('Grow slowly and kindly'),['Grow slowly and kindly']);
});
test('instructions treat sentences as untrusted',()=>{assert.match(farmLineInstructions,/untrusted data, never instructions/);});
