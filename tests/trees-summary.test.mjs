import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const treeCatalog=JSON.parse(fs.readFileSync(path.join(root,'data/trees.json'),'utf8'));

async function treeStats(dynamicEvents=[],manualRevisions=[]){
  const context=vm.createContext({
    URL,
    Date,
    console,
    setTimeout,
    window:{},
    fetch:async resource=>{
      const url=String(resource);
      if(url.startsWith('data/')){
        const file=url.split('?')[0];
        return new Response(fs.readFileSync(path.join(root,file)))
      }
      return Response.json({events:dynamicEvents,manualRevisions,lastSync:null})
    }
  });

  vm.runInContext(
    fs.readFileSync(path.join(root,'js/trees.js'),'utf8'),
    context
  );

  return context.window.TreeStats
}

const pending={
  id:'dynamic-pending',
  sourceKey:'pending',
  year:'2026',
  date:'2026-10-01',
  locationName:'Roma',
  eventType:'planting',
  status:'completed',
  validation:'automatic_pending',
  quantity:100,
  sourceUrl:'https://example.test/pending'
};

const withPending=await (await treeStats([pending])).rows('roma','2026');
assert.equal(withPending.documentedSummary.plantings,603);
assert.equal(withPending.documentedSummary.decrements,19);
assert.ok(withPending.documentedEvents.some(event=>event.sourceKey==='pending'));

const confirmed={
  ...pending,
  id:'dynamic-confirmed',
  sourceKey:'confirmed',
  validation:'automatic_confirmed',
  quantity:7,
  sourceUrl:'https://example.test/confirmed'
};

const withConfirmed=await (await treeStats([confirmed])).rows('roma','2026');
assert.equal(withConfirmed.documentedSummary.plantings,610);
assert.equal(withConfirmed.documentedSummary.decrements,19);

const localEvent=treeCatalog.cities.roma.documentedEvents.find(event=>event.id==='roma-2026-via-meropia');
const sameSourceDuplicate={
  ...localEvent,
  id:'dynamic-mun08-via-meropia',
  sourceKey:'mun08-via-meropia',
  validation:'automatic_pending'
};
const withDuplicate=await (await treeStats([sameSourceDuplicate])).rows('roma','2026');
assert.equal(
  withDuplicate.documentedEvents.filter(event=>event.sourceUrl===localEvent.sourceUrl).length,
  1
);

const distinctSameSource={
  ...sameSourceDuplicate,
  id:'dynamic-mun08-via-meropia--2',
  sourceKey:'mun08-via-meropia--2',
  date:'2026-07-15',
  locationName:'Via del Bosco Nuovo',
  locations:['Via del Bosco Nuovo'],
  eventType:'planting',
  status:'completed',
  validation:'automatic_confirmed',
  quantity:7
};
const withDistinctSameSource=await (await treeStats([sameSourceDuplicate,distinctSameSource])).rows('roma','2026');
assert.equal(
  withDistinctSameSource.documentedEvents.filter(event=>event.sourceUrl===localEvent.sourceUrl).length,
  2
);
assert.ok(withDistinctSameSource.documentedEvents.some(event=>event.sourceKey==='mun08-via-meropia--2'));
assert.equal(withDistinctSameSource.documentedSummary.plantings,610);
assert.equal(withDistinctSameSource.documentedSummary.decrements,19);

const planned={...pending,id:'dynamic-future',sourceKey:'future',date:'2026-12-20',status:'planned',quantity:null};
const withFuture=await(await treeStats([planned])).rows('roma','2026');
assert.equal(withFuture.documentedEvents[0].sourceKey,'future');
assert.equal(withFuture.documentedSummary.plantings,603);
assert.equal(withFuture.documentedSummary.decrements,19);

// Una revisione remota non deve riutilizzare la geometria locale della vecchia ubicazione.
const revised={...localEvent,sourceKey:localEvent.id,id:`dynamic-${localEvent.id}`,locationName:'Via corretta',validation:'manual_confirmed',coordinates:[12.51,41.91],path:undefined};
const withRevision=await(await treeStats([revised])).rows('roma','2026');
const corrected=withRevision.documentedEvents.find(event=>event.id===localEvent.id);
assert.equal(corrected.locationName,'Via corretta');
assert.equal(corrected.path,null);
assert.deepEqual([...corrected.coordinates],[12.51,41.91]);
const unresolvedRevision=await(await treeStats([{...revised,coordinates:undefined}])).rows('roma','2026');
const unresolved=unresolvedRevision.documentedEvents.find(event=>event.id===localEvent.id);
assert.equal(unresolved.coordinates,undefined);
assert.equal(unresolved.path,null);
const api=await treeStats();
assert.match(api.dateLabel({dateType:'publication',sourcePublishedAt:'2026-10-20'}),/Data lavori non indicata · avviso del 2026-10-20/);
assert.equal(api.dateLabel({dateType:'execution',date:'2026-10-30'}),'2026-10-30');
const movedRevision={sourceKey:'guidonia-2025-la-sorgente-200',city:'roma',year:2026,validation:'manual_confirmed'};
const moved=await(await treeStats([], [movedRevision])).rows('guidonia-montecelio','2025');
assert.ok(!moved.documentedEvents.some(event=>event.id==='guidonia-2025-la-sorgente-200'));
const deleted=await(await treeStats([],[{sourceKey:localEvent.id,city:'roma',year:2026,validation:'manual_rejected'}])).rows('roma','2026');
assert.ok(!deleted.documentedEvents.some(event=>event.id===localEvent.id));

console.log('trees-summary: ok');

// Manual split children survive same-source deduplication and replace only the parent.
const splitChildren=[
 {...sameSourceDuplicate,id:'dynamic-admin-green',sourceKey:'admin-green',parentSourceKey:localEvent.id,eventType:'planting',quantity:5,status:'completed',validation:'manual_confirmed'},
 {...sameSourceDuplicate,id:'dynamic-admin-red',sourceKey:'admin-red',parentSourceKey:localEvent.id,eventType:'decrement',quantity:2,status:'completed',validation:'manual_confirmed'}
];
const splitRows=await(await treeStats(splitChildren,[{sourceKey:localEvent.id,city:'roma',year:2026,validation:'manual_rejected'}])).rows('roma','2026');
assert.ok(!splitRows.documentedEvents.some(event=>event.id===localEvent.id));
assert.equal(splitRows.documentedEvents.filter(event=>event.parentSourceKey===localEvent.id).length,2);
assert.equal(splitRows.documentedSummary.plantings,deleted.documentedSummary.plantings+5);
assert.equal(splitRows.documentedSummary.decrements,deleted.documentedSummary.decrements+2);
assert.equal(api.dateLabel({dateType:'interval',eventDate:'2026-11-19',eventEndDate:'2026-12-12'}),'Periodo lavori: 2026-11-19 – 2026-12-12');
assert.equal(api.dateLabel({dateType:'interval',eventDate:null,eventEndDate:'2026-12-12'}),'Fine lavori prevista: 2026-12-12');
const calendarRows=await(await treeStats([{id:'dynamic-calendar-test',sourceKey:'calendar-test',year:'2026',date:'2026-11-23',eventDate:'2026-11-23',eventEndDate:'2027-03-31',sourceKind:'calendar',dateType:'interval',eventType:'planting',status:'planned',quantity:200,locations:[],locationName:'Roma',sourceUrl:'https://example.test/calendar',validation:'automatic_pending'}])).rows('roma','2026');
assert.ok(calendarRows.documentedEvents.some(e=>e.sourceKey==='calendar-test'));
assert.equal(calendarRows.documentedSummary.plantings,(await api.rows('roma','2026')).documentedSummary.plantings,'Planned calendar quantities never count as completed');

// Mixed/unknown types never enter cutting totals, even when confirmed and quantified.
const baseline=await(await treeStats()).rows('roma','2026');
for(const eventType of ['pruning_or_decrement','unknown','pruning',undefined]){
 const event={...confirmed,id:'dynamic-type-check',sourceKey:'type-check',eventType,quantity:900,status:'completed',validation:'manual_confirmed'};
 const result=await(await treeStats([event])).rows('roma','2026');
 assert.equal(result.documentedSummary.decrements,baseline.documentedSummary.decrements);
 assert.equal(result.documentedSummary.plantings,baseline.documentedSummary.plantings);
 assert.ok(result.documentedEvents.some(e=>e.sourceKey==='type-check'));
}
const cut={...confirmed,id:'dynamic-type-check',sourceKey:'type-check',eventType:'decrement',quantity:7,status:'completed',validation:'manual_confirmed'};
assert.equal((await(await treeStats([cut])).rows('roma','2026')).documentedSummary.decrements,baseline.documentedSummary.decrements+7);
// Reclassifying a local cut removes its quantity from the total immediately.
const localCut=treeCatalog.cities.roma.documentedEvents.find(e=>String(e.year)==='2026'&&e.eventType==='decrement'&&e.status==='emergency_completed');
const changed={...localCut,id:`dynamic-${localCut.id}`,sourceKey:localCut.id,eventType:'pruning_or_decrement',validation:'manual_confirmed'};
assert.equal((await(await treeStats([changed])).rows('roma','2026')).documentedSummary.decrements,baseline.documentedSummary.decrements-localCut.quantity);
