const OPEN_METEO_ARCHIVE='https://archive-api.open-meteo.com/v1/archive';
const NCEI_GSOY_STATIONS='https://gis.ncdc.noaa.gov/arcgis/rest/services/cdo/stations/MapServer/9/query';
const NCEI_GSOD_STATIONS='https://gis.ncdc.noaa.gov/arcgis/rest/services/cdo/stations/MapServer/6/query';
const NCEI_DATA='https://www.ncei.noaa.gov/access/services/data/v1';
const METEOSTAT_DAILY='https://data.meteostat.net/daily';
const ARPA_MICROMETEO_BASE='https://www.arpalazio.it/documents/20124/163276';

const PROD_ORIGIN='https://fabzip.github.io';
const NATIVE_RESOLUTION_DEG=0.1;
const MAX_GRID_POINTS=25;
const MAX_OBSERVED_STATIONS=18;
const MAX_NCEI_STATIONS=12;
const MAX_BBOX_WIDTH=12;
const MAX_BBOX_HEIGHT=9;
const CACHE_TTL=2592000;
const OBSERVED_COVERAGE_MIN=.75;
const TEMPERATURE_AGGREGATION_VERSION='annual-extremes-v1';

const METEOSTAT_OBSERVED_SOURCES=new Set([
  'isd_lite','metar','ghcnd','climat',
  'dwd_poi','dwd_hourly','dwd_daily',
  'eccc_hourly','eccc_daily'
]);

const LAZIO_BBOX=[11.35,40.75,14.10,42.95];

const ARPA_STATIONS=[
  {id:'AL001',name:'Tor Vergata',municipality:'Roma',latitude:41.84153,longitude:12.64792,elevation:104},
  {id:'AL002',name:'Latina',municipality:'Latina',latitude:41.485,longitude:12.84555,elevation:25},
  {id:'AL003',name:'Cavaliere',municipality:'Roma',latitude:41.92889,longitude:12.65832,elevation:57},
  {id:'AL004',name:'Castel di Guido',municipality:'Roma',latitude:41.88942,longitude:12.2665,elevation:61},
  {id:'AL005',name:'Istituto Jucci',municipality:'Rieti',latitude:42.42192,longitude:12.81172,elevation:379},
  {id:'AL006',name:'Aeroporto militare Frosinone',municipality:'Frosinone',latitude:41.64012,longitude:13.29754,elevation:178},
  {id:'AL007',name:'Boncompagni',municipality:'Roma',latitude:41.9096,longitude:12.49657,elevation:72},
  {id:'AL008',name:'Aeroporto militare Viterbo',municipality:'Viterbo',latitude:42.42887,longitude:12.05653,elevation:297},
  {id:'AL009',name:'Ceprano',municipality:'Ceprano',latitude:41.543958,longitude:13.483648,elevation:111,activeFrom:2023}
];

function json(data,status=200,headers={}){
  return new Response(JSON.stringify(data,null,2),{
    status,
    headers:{
      'Content-Type':'application/json; charset=utf-8',
      'X-Content-Type-Options':'nosniff',
      ...headers
    }
  })
}

function originAllowed(origin){
  if(!origin)return true;
  if(origin===PROD_ORIGIN)return true;

  try{
    const url=new URL(origin);
    return(
      (url.hostname==='localhost'||url.hostname==='127.0.0.1')&&
      (url.protocol==='http:'||url.protocol==='https:')
    )
  }catch{
    return false
  }
}

function corsHeaders(origin){
  if(!origin)return{};
  if(!originAllowed(origin))return null;

  return{
    'Access-Control-Allow-Origin':origin,
    'Access-Control-Allow-Methods':'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers':'Accept,Content-Type,Authorization',
    'Access-Control-Max-Age':'86400',
    'Vary':'Origin'
  }
}

function badRequest(message,cors={}){
  return json({error:message},400,cors)
}

function yearParam(value){
  const year=Number(value);
  const lastCompleteYear=new Date().getUTCFullYear()-1;

  return Number.isInteger(year)&&year>=1950&&year<=lastCompleteYear
    ?year
    :null
}

function bboxNumbers(value){
  const parts=String(value||'').split(',').map(Number);
  if(parts.length!==4||parts.some(v=>!Number.isFinite(v)))return null;

  const[minLon,minLat,maxLon,maxLat]=parts;
  if(
    minLon<-180||maxLon>180||
    minLat<-85||maxLat>85||
    minLon>=maxLon||minLat>=maxLat
  )return null;

  return parts.map(v=>Number(v.toFixed(4)))
}

function pointInsideBbox(lon,lat,bbox){
  const[minLon,minLat,maxLon,maxLat]=bbox;
  return lon>=minLon&&lon<=maxLon&&lat>=minLat&&lat<=maxLat
}

function bboxIntersects(a,b){
  return !(
    a[2]<b[0]||
    a[0]>b[2]||
    a[3]<b[1]||
    a[1]>b[3]
  )
}

function daysInYear(year){
  return new Date(Date.UTC(year,1,29)).getUTCMonth()===1?366:365
}

function average(values){
  const clean=(values||[]).filter(Number.isFinite);
  return clean.length
    ?clean.reduce((sum,value)=>sum+value,0)/clean.length
    :null
}

function finiteNumber(value){
  if(value===null||value===undefined||value==='')return null;
  if(typeof value==='number')return Number.isFinite(value)?value:null;

  const raw=String(value).trim();
  if(!raw||/^(?:nan|null|n\/a|nd|-{1,2})$/i.test(raw))return null;

  const number=Number(
    raw.replace(/\s+/g,'').replace(',','.')
  );

  return Number.isFinite(number)?number:null
}

function fixed(value,digits=2){
  return Number(Number(value).toFixed(digits))
}

function cacheRequest(path,params={}){
  const url=new URL(`https://qualita-aria-temperature-cache.invalid/${path}`);

  Object.entries(params).forEach(([key,value])=>{
    url.searchParams.set(key,String(value))
  });

  return new Request(url.toString(),{method:'GET'})
}

async function cacheGet(request){
  try{return await caches.default.match(request)}
  catch{return null}
}

function cachePut(request,response,ctx){
  try{ctx.waitUntil(caches.default.put(request,response.clone()))}
  catch{}
}

async function cachedResponse(cached,cors){
  const body=await cached.arrayBuffer();
  const headers=new Headers(cached.headers);

  Object.entries(cors).forEach(([key,value])=>{
    headers.set(key,value)
  });

  headers.set('X-Proxy-Cache','HIT');
  return new Response(body,{status:200,headers})
}

function cacheableJson(payload,cors,ctx,key){
  const serialized=JSON.stringify(payload);
  const cacheHeaders={
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':`public, max-age=${CACHE_TTL}`,
    'X-Content-Type-Options':'nosniff',
    'X-Proxy-Cache':'MISS',
    'X-Qualita-Aria-Proxy':'Temperature'
  };

  cachePut(
    key,
    new Response(serialized,{status:200,headers:cacheHeaders}),
    ctx
  );

  return new Response(serialized,{
    status:200,
    headers:{...cacheHeaders,...cors}
  })
}

/* ================================================================
 * ERA5-Land
 * ================================================================ */

function roundTo(value,step){
  return Number((Math.round(value/step)*step).toFixed(4))
}

function ceilTo(value,step){
  return Number((Math.ceil((value-1e-9)/step)*step).toFixed(4))
}

function floorTo(value,step){
  return Number((Math.floor((value+1e-9)/step)*step).toFixed(4))
}

function candidateStep(bbox){
  const width=bbox[2]-bbox[0];
  const height=bbox[3]-bbox[1];

  let step=NATIVE_RESOLUTION_DEG;
  while(
    (Math.floor(width/step)+1)*(Math.floor(height/step)+1)>MAX_GRID_POINTS
  ){
    step=Number((step+NATIVE_RESOLUTION_DEG).toFixed(1))
  }

  return step
}

function gridForBbox(bbox){
  const step=candidateStep(bbox);
  const[minLon,minLat,maxLon,maxLat]=bbox;

  let lonStart=ceilTo(minLon,step);
  let lonEnd=floorTo(maxLon,step);
  let latStart=ceilTo(minLat,step);
  let latEnd=floorTo(maxLat,step);

  if(lonStart>lonEnd){
    lonStart=lonEnd=roundTo((minLon+maxLon)/2,NATIVE_RESOLUTION_DEG)
  }
  if(latStart>latEnd){
    latStart=latEnd=roundTo((minLat+maxLat)/2,NATIVE_RESOLUTION_DEG)
  }

  const points=[];
  for(
    let lat=latStart;
    lat<=latEnd+1e-9;
    lat=Number((lat+step).toFixed(4))
  ){
    for(
      let lon=lonStart;
      lon<=lonEnd+1e-9;
      lon=Number((lon+step).toFixed(4))
    ){
      points.push({
        latitude:Number(lat.toFixed(4)),
        longitude:Number(lon.toFixed(4))
      })
    }
  }

  return{
    points:points.slice(0,MAX_GRID_POINTS),
    sampleStepDegrees:step
  }
}

function annualDates(year){
  return{
    start:`${year}-01-01`,
    end:`${year}-12-31`
  }
}

function annualStatsFromDaily(daily){
  const means=(daily?.temperature_2m_mean||[])
    .map(Number).filter(Number.isFinite);
  const mins=(daily?.temperature_2m_min||[])
    .map(Number).filter(Number.isFinite);
  const maxs=(daily?.temperature_2m_max||[])
    .map(Number).filter(Number.isFinite);

  if(!means.length||!mins.length||!maxs.length)return null;

  return{
    min:fixed(Math.min(...mins)),
    mean:fixed(average(means)),
    max:fixed(Math.max(...maxs)),
    observations:Math.min(mins.length,means.length,maxs.length)
  }
}

function annualArchiveUrl(points,year){
  const{start,end}=annualDates(year);
  const url=new URL(OPEN_METEO_ARCHIVE);

  url.searchParams.set(
    'latitude',
    points.map(point=>point.latitude).join(',')
  );
  url.searchParams.set(
    'longitude',
    points.map(point=>point.longitude).join(',')
  );
  url.searchParams.set('start_date',start);
  url.searchParams.set('end_date',end);
  url.searchParams.set(
    'daily',
    'temperature_2m_mean,temperature_2m_min,temperature_2m_max'
  );
  url.searchParams.set('models','era5_land');
  url.searchParams.set('timezone','GMT');
  url.searchParams.set('temperature_unit','celsius');
  url.searchParams.set('cell_selection','nearest');

  return{url,start,end}
}

async function fetchEraBatch(points,year){
  const{url,start,end}=annualArchiveUrl(points,year);
  const started=Date.now();

  const response=await fetch(url.toString(),{
    headers:{Accept:'application/json'}
  });

  const payload=await response.json().catch(()=>null);

  if(!response.ok){
    const error=new Error(
      `Open-Meteo HTTP ${response.status}: `+
      String(payload?.reason||payload?.error||'errore upstream')
    );
    error.status=response.status;
    throw error
  }

  return{
    payload,
    start,
    end,
    upstreamMs:Date.now()-started
  }
}

function normalizeEraLocations(payload,requested){
  const locations=Array.isArray(payload)?payload:[payload];
  const seen=new Set();
  const results=[];

  locations.forEach((location,index)=>{
    const latitude=Number(location?.latitude);
    const longitude=Number(location?.longitude);
    const stats=annualStatsFromDaily(location?.daily);

    if(
      !Number.isFinite(latitude)||
      !Number.isFinite(longitude)||
      !stats
    )return;

    const cellKey=`${latitude.toFixed(3)},${longitude.toFixed(3)}`;
    if(seen.has(cellKey))return;
    seen.add(cellKey);

    results.push({
      id:`era5-land:${cellKey}`,
      name:`Cella ERA5-Land ${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
      latitude,
      longitude,
      elevation:Number.isFinite(Number(location?.elevation))
        ?Number(location.elevation)
        :null,
      ...stats,
      unit:'°C',
      requested:requested[index]||null,
      type:'climate-reanalysis',
      sourceTemperature:'Copernicus ERA5-Land',
      resolutionKm:'circa 9 km'
    })
  });

  return results
}

async function eraViewportResponse(ctx,cors,{bbox,year}){
  const width=bbox[2]-bbox[0];
  const height=bbox[3]-bbox[1];

  if(width>MAX_BBOX_WIDTH||height>MAX_BBOX_HEIGHT){
    return json({
      error:'Area temperatura troppo ampia. Aumenta lo zoom per caricare ERA5-Land.',
      code:'AREA_TOO_WIDE',
      maxWidth:MAX_BBOX_WIDTH,
      maxHeight:MAX_BBOX_HEIGHT
    },413,{...cors,'Cache-Control':'no-store'})
  }

  const grid=gridForBbox(bbox);
  const key=cacheRequest('era-year',{
    aggregation:TEMPERATURE_AGGREGATION_VERSION,
    year,
    points:grid.points
      .map(point=>`${point.latitude.toFixed(2)},${point.longitude.toFixed(2)}`)
      .join(';')
  });

  const cached=await cacheGet(key);
  if(cached)return cachedResponse(cached,cors);

  try{
    const batch=await fetchEraBatch(grid.points,year);
    const results=normalizeEraLocations(batch.payload,grid.points);

    return cacheableJson({
      meta:{
        source:'Copernicus ERA5-Land via Open-Meteo',
        type:'climate-reanalysis',
        variable:'temperature_2m',
        aggregation:'annual absolute minimum / mean of daily means / absolute maximum',
        nativeResolutionDegrees:NATIVE_RESOLUTION_DEG,
        nativeResolutionApproxKm:'9–11',
        sampleStepDegrees:grid.sampleStepDegrees,
        requestedPoints:grid.points.length,
        returnedCells:results.length,
        bbox,
        year,
        startDate:batch.start,
        endDate:batch.end,
        upstreamMs:batch.upstreamMs,
        generatedAt:new Date().toISOString()
      },
      results
    },cors,ctx,key)
  }catch(err){
    return json({
      error:String(err.message||err),
      upstreamStatus:err.status||null
    },502,{...cors,'Cache-Control':'no-store'})
  }
}

/* ================================================================
 * ARPA Lazio physical micro-meteorological stations
 * ================================================================ */

function arpaFileUrl(year){
  const filename=year>=2022
    ?`${year}_all.csv`
    :`${year}.csv`;

  return`${ARPA_MICROMETEO_BASE}/${filename}`
}

function normalizeHeader(value){
  return String(value||'')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g,' ')
    .trim()
}

function csvDelimiter(line){
  const candidates=[';',',','\t'];
  let best=';';
  let bestCount=-1;

  for(const delimiter of candidates){
    let count=0;
    let quoted=false;

    for(const ch of line){
      if(ch==='"')quoted=!quoted;
      else if(!quoted&&ch===delimiter)count++
    }

    if(count>bestCount){
      best=delimiter;
      bestCount=count
    }
  }

  return best
}

function splitCsvLine(line,delimiter){
  const out=[];
  let current='';
  let quoted=false;

  for(let index=0;index<line.length;index++){
    const char=line[index];

    if(char==='"'){
      if(quoted&&line[index+1]==='"'){
        current+='"';
        index++;
      }else{
        quoted=!quoted
      }
      continue
    }

    if(char===delimiter&&!quoted){
      out.push(current);
      current='';
    }else{
      current+=char
    }
  }

  out.push(current);
  return out.map(value=>value.trim())
}

function findHeader(headers,predicates){
  for(const predicate of predicates){
    const index=headers.findIndex(predicate);
    if(index>=0)return index
  }
  return-1
}

function arpaSchema(headers){
  const station=findHeader(headers,[
    header=>header==='codice stazione',
    header=>header==='cod stazione',
    header=>header==='id stazione',
    header=>header==='stazione',
    header=>header.includes('codice')&&header.includes('staz')
  ]);

  const date=findHeader(headers,[
    header=>header==='data',
    header=>header==='date',
    header=>header==='giorno',
    header=>header.includes('data')&&!header.includes('ora')
  ]);

  const datetime=findHeader(headers,[
    header=>header.includes('timestamp'),
    header=>header.includes('data ora'),
    header=>header.includes('datetime')
  ]);

  const parameter=findHeader(headers,[
    header=>header==='parametro',
    header=>header==='parameter',
    header=>header==='grandezza',
    header=>header.includes('parametr')
  ]);

  const genericValue=findHeader(headers,[
    header=>header==='valore',
    header=>header==='value',
    header=>header==='misura'
  ]);

  const temperature=findHeader(headers,[
    header=>header==='t',
    header=>header==='ta',
    header=>header==='temp',
    header=>header==='taria',
    header=>header==='temperatura',
    header=>header==='temperatura aria',
    header=>header.includes('temp aria'),
    header=>
      header.includes('temperatura')&&
      !header.includes('radi')&&
      !header.includes('suolo')&&
      !header.includes('min')&&
      !header.includes('max')
  ]);

  return{
    station,
    date,
    datetime,
    parameter,
    genericValue,
    temperature
  }
}

function parseDateKey(value,year){
  const raw=String(value||'').trim();
  if(!raw)return null;

  let match=raw.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if(match){
    const y=Number(match[1]);
    const m=Number(match[2]);
    const d=Number(match[3]);

    return y===year
      ?`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`
      :null
  }

  match=raw.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if(match){
    const d=Number(match[1]);
    const m=Number(match[2]);
    const y=Number(match[3]);

    return y===year
      ?`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`
      :null
  }

  match=raw.match(/^(\d{4})(\d{2})(\d{2})/);
  if(match&&Number(match[1])===year){
    return`${match[1]}-${match[2]}-${match[3]}`
  }

  return null
}

function temperatureParameter(value){
  const normalized=normalizeHeader(value);

  return(
    normalized==='t'||
    normalized==='ta'||
    normalized==='temp'||
    normalized==='taria'||
    normalized.includes('temperatura aria')||
    normalized.includes('temperatura')
  )
}

function arpaStationCode(row,schema){
  const explicit=schema.station>=0
    ?String(row[schema.station]||'').trim().toUpperCase()
    :'';

  if(/^AL00[1-9]$/.test(explicit))return explicit;

  for(const value of row){
    const candidate=String(value||'').trim().toUpperCase();
    if(/^AL00[1-9]$/.test(candidate))return candidate
  }

  return null
}

function arpaTemperature(row,schema){
  if(schema.parameter>=0&&schema.genericValue>=0){
    if(!temperatureParameter(row[schema.parameter]))return null;

    const value=finiteNumber(row[schema.genericValue]);
    return value!==null&&value>=-50&&value<=60?value:null
  }

  if(schema.temperature>=0){
    const value=finiteNumber(row[schema.temperature]);
    return value!==null&&value>=-50&&value<=60?value:null
  }

  return null
}

function accumulateReading(store,station,day,value){
  if(!store.has(station))store.set(station,new Map());
  const days=store.get(station);

  if(!days.has(day)){
    days.set(day,{
      count:0,
      sum:0,
      min:Infinity,
      max:-Infinity
    })
  }

  const entry=days.get(day);
  entry.count++;
  entry.sum+=value;
  entry.min=Math.min(entry.min,value);
  entry.max=Math.max(entry.max,value)
}

function aggregateArpaCsv(text,year){
  const lines=String(text||'')
    .replace(/^\uFEFF/,'')
    .split(/\r?\n/)
    .filter(line=>line.trim().length);

  if(lines.length<2){
    throw new Error('ARPA Lazio: CSV micro-meteorologico vuoto.')
  }

  const delimiter=csvDelimiter(lines[0]);
  const rawHeaders=splitCsvLine(lines[0],delimiter);
  const headers=rawHeaders.map(normalizeHeader);
  const schema=arpaSchema(headers);

  if(
    schema.temperature<0&&
    !(schema.parameter>=0&&schema.genericValue>=0)
  ){
    const error=new Error(
      'ARPA Lazio: colonna temperatura non riconosciuta nel CSV.'
    );
    error.headers=rawHeaders.slice(0,30);
    throw error
  }

  const byStation=new Map();
  let acceptedReadings=0;

  for(let index=1;index<lines.length;index++){
    const row=splitCsvLine(lines[index],delimiter);
    if(row.length<2)continue;

    const station=arpaStationCode(row,schema);
    if(!station)continue;

    const stationMeta=ARPA_STATIONS.find(item=>item.id===station);
    if(!stationMeta)continue;
    if(stationMeta.activeFrom&&year<stationMeta.activeFrom)continue;

    const dateValue=schema.datetime>=0
      ?row[schema.datetime]
      :schema.date>=0
        ?row[schema.date]
        :row.find(value=>parseDateKey(value,year));

    const day=parseDateKey(dateValue,year);
    if(!day)continue;

    const value=arpaTemperature(row,schema);
    if(value===null)continue;

    accumulateReading(byStation,station,day,value);
    acceptedReadings++
  }

  const requiredDays=Math.ceil(daysInYear(year)*OBSERVED_COVERAGE_MIN);
  const results=[];

  for(const station of ARPA_STATIONS){
    if(station.activeFrom&&year<station.activeFrom)continue;

    const days=byStation.get(station.id);
    if(!days)continue;

    const dailyMin=[];
    const dailyMean=[];
    const dailyMax=[];

    for(const day of days.values()){
      if(day.count<2)continue;

      dailyMin.push(day.min);
      dailyMean.push(day.sum/day.count);
      dailyMax.push(day.max)
    }

    const validDays=Math.min(
      dailyMin.length,
      dailyMean.length,
      dailyMax.length
    );

    if(validDays<requiredDays)continue;

    results.push({
      id:station.id,
      name:station.name,
      municipality:station.municipality,
      latitude:station.latitude,
      longitude:station.longitude,
      elevation:station.elevation,
      min:fixed(Math.min(...dailyMin)),
      mean:fixed(average(dailyMean)),
      max:fixed(Math.max(...dailyMax)),
      validDays,
      coverage:fixed(validDays/daysInYear(year)*100,1),
      type:'measured',
      sourceTemperature:'ARPA Lazio',
      network:'Rete micro-meteorologica ARPA Lazio'
    })
  }

  return{
    results,
    parser:{
      delimiter:delimiter==='\t'?'TAB':delimiter,
      headers:rawHeaders.slice(0,30),
      schema,
      lines:lines.length,
      acceptedReadings
    }
  }
}

async function fetchArpaObserved(year,ctx){
  if(year<2013||year>2025){
    return{
      meta:{
        source:'ARPA Lazio',
        reason:'Anno fuori dalla copertura pubblicata 2013–2025'
      },
      results:[]
    }
  }

  const key=cacheRequest('arpa-observed',{
    aggregation:TEMPERATURE_AGGREGATION_VERSION,
    year
  });
  const cached=await cacheGet(key);

  if(cached){
    return await cached.json()
  }

  const url=arpaFileUrl(year);
  const started=Date.now();
  const response=await fetch(url,{
    headers:{Accept:'text/csv,text/plain,*/*'}
  });

  if(!response.ok){
    const error=new Error(`ARPA Lazio CSV HTTP ${response.status}`);
    error.status=response.status;
    throw error
  }

  const text=await response.text();
  const aggregated=aggregateArpaCsv(text,year);

  const payload={
    meta:{
      source:'ARPA Lazio',
      network:'Rete micro-meteorologica',
      type:'measured',
      year,
      file:url,
      stationsPublished:ARPA_STATIONS.length,
      stationsWithSufficientData:aggregated.results.length,
      coverageThresholdPct:OBSERVED_COVERAGE_MIN*100,
      upstreamMs:Date.now()-started,
      parser:aggregated.parser,
      generatedAt:new Date().toISOString()
    },
    results:aggregated.results
  };

  cachePut(
    key,
    new Response(JSON.stringify(payload),{
      headers:{
        'Content-Type':'application/json; charset=utf-8',
        'Cache-Control':`public, max-age=${CACHE_TTL}`
      }
    }),
    ctx
  );

  return payload
}

/* ================================================================
 * NOAA/NCEI Global Summary of the Year — physical stations
 *
 * EMNT = Extreme Min Temp
 * TAVG = Annual Mean Temp
 * EMXT = Extreme Max Temp
 * ================================================================ */

function normalizeNceiStationId(value){
  return String(value||'')
    .replace(/^(?:GHCND|GSOY):/i,'')
    .trim()
}

function arcGisDateCoversYear(value,year,side){
  if(value===null||value===undefined||value==='')return true;

  const numeric=Number(value);
  let date=null;

  if(Number.isFinite(numeric)&&numeric>1000000000){
    date=new Date(numeric)
  }else{
    const parsed=Date.parse(String(value));
    if(Number.isFinite(parsed))date=new Date(parsed)
  }

  if(!date||Number.isNaN(date.getTime()))return true;

  const stationYear=date.getUTCFullYear();
  return side==='begin'
    ?stationYear<=year
    :stationYear>=year
}

function extractGsoyStations(payload,bbox,year){
  const features=Array.isArray(payload?.features)?payload.features:[];
  const seen=new Set();
  const stations=[];

  for(const feature of features){
    const a=feature?.attributes||feature||{};
    const id=normalizeNceiStationId(a.STATION_ID);
    const latitude=finiteNumber(a.LATITUDE);
    const longitude=finiteNumber(a.LONGITUDE);

    if(
      !id||
      seen.has(id)||
      latitude===null||
      longitude===null||
      !pointInsideBbox(longitude,latitude,bbox)
    )continue;

    if(
      !arcGisDateCoversYear(a.DATA_BEGIN_DATE,year,'begin')||
      !arcGisDateCoversYear(a.DATA_END_DATE,year,'end')
    )continue;

    seen.add(id);
    stations.push({
      id,
      name:String(a.STATION_NAME||id),
      country:String(a.COUNTRY||''),
      latitude,
      longitude,
      elevation:finiteNumber(a.ELEVATION)
    });

    if(stations.length>=MAX_NCEI_STATIONS)break
  }

  return stations
}

async function discoverNceiStations(year,bbox){
  const url=new URL(NCEI_GSOY_STATIONS);

  url.searchParams.set('where','1=1');
  url.searchParams.set(
    'geometry',
    `${bbox[0]},${bbox[1]},${bbox[2]},${bbox[3]}`
  );
  url.searchParams.set('geometryType','esriGeometryEnvelope');
  url.searchParams.set('inSR','4326');
  url.searchParams.set('spatialRel','esriSpatialRelIntersects');
  url.searchParams.set(
    'outFields',
    'STATION_ID,STATION_NAME,DATA_BEGIN_DATE,DATA_END_DATE,COUNTRY,LATITUDE,LONGITUDE,ELEVATION'
  );
  url.searchParams.set('returnGeometry','false');
  url.searchParams.set('resultRecordCount','100');
  url.searchParams.set('f','json');

  const response=await fetch(url.toString(),{
    headers:{Accept:'application/json'}
  });
  const payload=await response.json().catch(()=>null);

  if(!response.ok||payload?.error){
    const detail=payload?.error?.message||`HTTP ${response.status}`;
    const error=new Error(`NOAA/NCEI GSOY station search: ${detail}`);
    error.status=response.status;
    throw error
  }

  return{
    stations:extractGsoyStations(payload,bbox,year),
    searchUrl:url.toString()
  }
}

async function fetchNceiGsoy(year,stations){
  if(!stations.length)return[];

  const url=new URL(NCEI_DATA);
  url.searchParams.set('dataset','global-summary-of-the-year');
  url.searchParams.set(
    'stations',
    stations.map(station=>station.id).join(',')
  );
  url.searchParams.set('startDate',`${year}-01-01`);
  url.searchParams.set('endDate',`${year}-12-31`);
  url.searchParams.set('dataTypes','TAVG,EMNT,EMXT');
  url.searchParams.set('includeStationName','true');
  url.searchParams.set('includeStationLocation','true');
  url.searchParams.set('units','metric');
  url.searchParams.set('format','json');

  const response=await fetch(url.toString(),{
    headers:{Accept:'application/json'}
  });
  const payload=await response.json().catch(()=>null);

  if(!response.ok){
    const error=new Error(`NOAA/NCEI GSOY data HTTP ${response.status}`);
    error.status=response.status;
    throw error
  }

  return Array.isArray(payload)?payload:[]
}

function aggregateNceiGsoy(year,stationMeta,records){
  const metaById=new Map(
    stationMeta.map(station=>[station.id,station])
  );
  const results=[];

  for(const record of records){
    const id=normalizeNceiStationId(record.STATION??record.station);
    const meta=metaById.get(id);
    if(!meta)continue;

    const min=finiteNumber(record.EMNT??record.emnt);
    const mean=finiteNumber(record.TAVG??record.tavg);
    const max=finiteNumber(record.EMXT??record.emxt);

    if(min===null||mean===null||max===null)continue;

    const latitude=
      finiteNumber(record.LATITUDE??record.latitude)??meta.latitude;
    const longitude=
      finiteNumber(record.LONGITUDE??record.longitude)??meta.longitude;

    if(!Number.isFinite(latitude)||!Number.isFinite(longitude))continue;

    results.push({
      id,
      name:String(record.NAME??record.name??meta.name??id),
      latitude,
      longitude,
      elevation:
        finiteNumber(record.ELEVATION??record.elevation)??meta.elevation,
      min:fixed(min),
      mean:fixed(mean),
      max:fixed(max),
      validDays:null,
      coverage:null,
      type:'measured',
      annualSummary:true,
      sourceTemperature:'NOAA/NCEI Global Summary of the Year',
      network:'GSOY'
    })
  }

  return results
}

async function fetchNceiObserved(year,bbox){
  const started=Date.now();
  const discovery=await discoverNceiStations(year,bbox);

  if(!discovery.stations.length){
    return{
      meta:{
        source:'NOAA/NCEI Global Summary of the Year',
        type:'measured',
        year,
        stationsDiscovered:0,
        stationsWithAnnualTemperature:0,
        upstreamMs:Date.now()-started
      },
      results:[]
    }
  }

  const records=await fetchNceiGsoy(year,discovery.stations);
  const results=aggregateNceiGsoy(year,discovery.stations,records);

  return{
    meta:{
      source:'NOAA/NCEI Global Summary of the Year',
      type:'measured',
      year,
      stationsDiscovered:discovery.stations.length,
      stationsWithAnnualTemperature:results.length,
      annualRows:records.length,
      annualElements:['EMNT','TAVG','EMXT'],
      upstreamMs:Date.now()-started,
      generatedAt:new Date().toISOString()
    },
    results
  }
}

/* ================================================================
 * Meteostat — fallback osservazionale basato su stazioni GSOD/WMO.
 *
 * I dump Meteostat possono contenere dati modellati. Per questo vengono
 * accettati soltanto i giorni nei quali TEMP, TMIN e TMAX dichiarano
 * esclusivamente provider osservativi presenti nella allowlist.
 * TMIN e TMAX giornalieri vengono ridotti agli estremi assoluti annuali.
 * ================================================================ */

function compactDateCoversYear(value,year,side){
  const match=String(value||'').match(/^(\d{4})/);
  if(!match)return true;
  const stationYear=Number(match[1]);
  return side==='begin'?stationYear<=year:stationYear>=year
}

function meteostatIdFromGsod(attributes){
  const aws=String(attributes?.AWS||'').replace(/\D/g,'');
  if(/^\d{6}$/.test(aws)&&aws.endsWith('0'))return aws.slice(0,5);
  if(/^\d{5}$/.test(aws))return aws;

  const awsban=String(attributes?.AWSBAN||'').replace(/\D/g,'');
  if(/^\d{11}$/.test(awsban))return awsban.slice(0,5);
  return''
}

function extractGsodStations(payload,bbox,year){
  const features=Array.isArray(payload?.features)?payload.features:[];
  const seen=new Set();
  const stations=[];

  for(const feature of features){
    const a=feature?.attributes||feature||{};
    const id=meteostatIdFromGsod(a);
    const latitude=finiteNumber(a.LATITUDE);
    const longitude=finiteNumber(a.LONGITUDE);

    if(
      !id||seen.has(id)||latitude===null||longitude===null||
      !pointInsideBbox(longitude,latitude,bbox)
    )continue;

    if(
      !compactDateCoversYear(a.BEG_DATE,year,'begin')||
      !compactDateCoversYear(a.END_DATE,year,'end')
    )continue;

    seen.add(id);
    stations.push({
      id,
      name:String(a.STATION||a.ICAO||id),
      icao:String(a.ICAO||''),
      wmo:id,
      latitude,
      longitude,
      elevation:finiteNumber(a.ELEVATION)
    });

    if(stations.length>=MAX_NCEI_STATIONS)break
  }

  return stations
}

async function discoverMeteostatStations(year,bbox){
  const url=new URL(NCEI_GSOD_STATIONS);
  url.searchParams.set('where','1=1');
  url.searchParams.set('geometry',bbox.join(','));
  url.searchParams.set('geometryType','esriGeometryEnvelope');
  url.searchParams.set('inSR','4326');
  url.searchParams.set('spatialRel','esriSpatialRelIntersects');
  url.searchParams.set(
    'outFields',
    'STATION,AWS,WBAN,AWSBAN,ICAO,BEG_DATE,END_DATE,COUNTRY,LATITUDE,LONGITUDE,ELEVATION'
  );
  url.searchParams.set('returnGeometry','false');
  url.searchParams.set('resultRecordCount','100');
  url.searchParams.set('f','json');

  const response=await fetch(url.toString(),{headers:{Accept:'application/json'}});
  const payload=await response.json().catch(()=>null);

  if(!response.ok||payload?.error){
    const detail=payload?.error?.message||`HTTP ${response.status}`;
    throw new Error(`Catalogo stazioni NOAA GSOD: ${detail}`)
  }

  return extractGsodStations(payload,bbox,year)
}

async function responseTextMaybeGzip(response){
  const bytes=await response.arrayBuffer();
  const signature=new Uint8Array(bytes,0,Math.min(2,bytes.byteLength));

  if(signature[0]===0x1f&&signature[1]===0x8b){
    const stream=new Blob([bytes]).stream()
      .pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text()
  }

  return new TextDecoder().decode(bytes)
}

function parseSimpleCsv(text){
  const lines=String(text||'').trim().split(/\r?\n/);
  if(lines.length<2)return[];
  const headers=lines[0].split(',').map(value=>value.trim());

  return lines.slice(1).map(line=>{
    const cells=line.split(',');
    return Object.fromEntries(headers.map((header,index)=>[
      header,String(cells[index]??'').trim()
    ]))
  })
}

function observedMeteostatSource(value){
  const sources=String(value||'').trim().split(/\s+/).filter(Boolean);
  return sources.length>0&&sources.every(source=>
    METEOSTAT_OBSERVED_SOURCES.has(source)
  )
}

async function fetchMeteostatStationYear(station,year){
  const url=`${METEOSTAT_DAILY}/${year}/${encodeURIComponent(station.id)}.csv.gz`;
  const response=await fetch(url,{headers:{Accept:'application/gzip,text/csv'}});

  if(response.status===404)return null;
  if(!response.ok)throw new Error(`Meteostat ${station.id}: HTTP ${response.status}`);

  const records=parseSimpleCsv(await responseTextMaybeGzip(response));
  const valid=records.filter(record=>
    finiteNumber(record.temp)!==null&&
    finiteNumber(record.tmin)!==null&&
    finiteNumber(record.tmax)!==null&&
    observedMeteostatSource(record.temp_source)&&
    observedMeteostatSource(record.tmin_source)&&
    observedMeteostatSource(record.tmax_source)
  );

  const validDays=valid.length;
  const coverage=validDays/daysInYear(year);
  if(coverage<OBSERVED_COVERAGE_MIN)return null;

  return{
    id:`meteostat:${station.id}`,
    name:station.name,
    latitude:station.latitude,
    longitude:station.longitude,
    elevation:station.elevation,
    min:fixed(Math.min(...valid.map(record=>finiteNumber(record.tmin)))),
    mean:fixed(average(valid.map(record=>finiteNumber(record.temp)))),
    max:fixed(Math.max(...valid.map(record=>finiteNumber(record.tmax)))),
    validDays,
    coverage:fixed(coverage*100,1),
    type:'measured',
    annualSummary:true,
    sourceTemperature:'Meteostat · sole fonti osservative',
    network:'Meteostat observational',
    wmo:station.wmo,
    icao:station.icao,
    observedProviders:[...new Set(valid.flatMap(record=>[
      ...String(record.temp_source).split(/\s+/),
      ...String(record.tmin_source).split(/\s+/),
      ...String(record.tmax_source).split(/\s+/)
    ]).filter(Boolean))]
  }
}

async function fetchMeteostatObserved(year,bbox){
  const started=Date.now();
  const stations=await discoverMeteostatStations(year,bbox);
  const settled=await Promise.allSettled(
    stations.map(station=>fetchMeteostatStationYear(station,year))
  );
  const results=settled
    .filter(item=>item.status==='fulfilled'&&item.value)
    .map(item=>item.value);

  return{
    meta:{
      source:'Meteostat observational station dumps',
      catalog:'NOAA/NCEI Global Summary of the Day station layer',
      type:'measured',
      modelDataAccepted:false,
      allowedProviders:[...METEOSTAT_OBSERVED_SOURCES],
      year,
      stationsDiscovered:stations.length,
      stationsWithSufficientData:results.length,
      coverageThresholdPct:OBSERVED_COVERAGE_MIN*100,
      failedRequests:settled.filter(item=>item.status==='rejected').length,
      upstreamMs:Date.now()-started
    },
    results
  }
}

function haversineKm(a,b){
  const rad=value=>value*Math.PI/180;
  const dLat=rad(b.latitude-a.latitude);
  const dLon=rad(b.longitude-a.longitude);
  const lat1=rad(a.latitude);
  const lat2=rad(b.latitude);

  const h=
    Math.sin(dLat/2)**2+
    Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2;

  return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h))
}

function mergeObservedSources(...groups){
  const merged=[];

  for(const station of groups.flat()){
    const duplicate=merged.some(existing=>
      haversineKm(existing,station)<15
    );
    if(!duplicate)merged.push(station)
  }

  return merged.slice(0,MAX_OBSERVED_STATIONS)
}

/* ================================================================
 * Provider routing
 * ================================================================ */

async function observedResponse(ctx,cors,{pollutantSource,year,bbox}){
  const key=cacheRequest('observed',{
    aggregation:TEMPERATURE_AGGREGATION_VERSION,
    pollutantSource,
    year,
    bbox:bbox.map(value=>value.toFixed(2)).join(',')
  });

  const cached=await cacheGet(key);
  if(cached)return cachedResponse(cached,cors);

  const started=Date.now();

  try{
    if(pollutantSource==='arpa'){
      const arpa=await fetchArpaObserved(year,ctx);
      const results=(arpa.results||[]).filter(station=>
        pointInsideBbox(
          station.longitude,
          station.latitude,
          bbox
        )
      );

      return cacheableJson({
        meta:{
          pollutantSource,
          temperatureProvider:'ARPA Lazio',
          providerStrategy:
            'Physical ARPA Lazio micro-meteorological network only',
          type:'measured',
          year,
          bbox,
          sourceMeta:arpa.meta,
          stationsUsed:results.length,
          durationMs:Date.now()-started
        },
        results
      },cors,ctx,key)
    }

    if(pollutantSource==='eea'){
      let arpaResults=[];
      let arpaMeta=null;

      if(
        year>=2013&&
        year<=2025&&
        bboxIntersects(bbox,LAZIO_BBOX)
      ){
        try{
          const arpa=await fetchArpaObserved(year,ctx);
          arpaMeta=arpa.meta;
          arpaResults=(arpa.results||[]).filter(station=>
            pointInsideBbox(
              station.longitude,
              station.latitude,
              bbox
            )
          )
        }catch(err){
          arpaMeta={error:String(err.message||err)}
        }
      }

      let ncei={results:[],meta:null};
      let meteostat={results:[],meta:null};

      try{
        ncei=await fetchNceiObserved(year,bbox)
      }catch(err){
        ncei={
          results:[],
          meta:{error:String(err.message||err)}
        }
      }

      try{
        meteostat=await fetchMeteostatObserved(year,bbox)
      }catch(err){
        meteostat={
          results:[],
          meta:{error:String(err.message||err)}
        }
      }

      const results=mergeObservedSources(
        arpaResults,
        ncei.results||[],
        meteostat.results||[]
      );

      return cacheableJson({
        meta:{
          pollutantSource,
          temperatureProvider:
            'Physical meteorological stations',
          providerStrategy:
            'ARPA Lazio in Lazio, then NOAA/NCEI GSOY, then observation-only Meteostat station data',
          sciaStatus:
            'SCIA/ISPRA remains preferred for future Italian integration but no compatible machine endpoint is used by this release.',
          type:'measured',
          year,
          bbox,
          arpa:arpaMeta,
          ncei:ncei.meta,
          meteostat:meteostat.meta,
          stationsUsed:results.length,
          durationMs:Date.now()-started
        },
        results
      },cors,ctx,key)
    }

    return badRequest(
      'Fonte inquinante non supportata per stazioni meteorologiche fisiche.',
      cors
    )
  }catch(err){
    return json({
      error:String(err.message||err),
      pollutantSource,
      year
    },502,{...cors,'Cache-Control':'no-store'})
  }
}

const TREE_SOURCE_ORIGIN='https://www.comune.roma.it';
const TREE_MAX_PAGES_PER_RUN=40;
const TREE_ARCHIVE_SOURCES=[
  {
    id:'roma-service',city:'roma',origin:TREE_SOURCE_ORIGIN,
    pageUrl:page=>`https://www.comune.roma.it/web/it/informazioni-di-servizio.page?tem=verde_urbano&pagina=${page}`,
    detailPattern:/(?:informazione-di-servizio\.page\?contentId=IDS\d+)/i
  },
  {
    id:'roma-service-environment',city:'roma',origin:TREE_SOURCE_ORIGIN,
    pageUrl:page=>`https://www.comune.roma.it/web/it/informazioni-di-servizio.page?struttura=dip_lm&tem=ambiente&pagina=${page}`,
    detailPattern:/(?:informazione-di-servizio\.page\?contentId=IDS\d+)/i
  },
  {
    id:'roma-news',city:'roma',origin:TREE_SOURCE_ORIGIN,
    pageUrl:page=>`https://www.comune.roma.it/web/it/notizie.page?tem=verde_urbano&pagina=${page}`,
    detailPattern:/(?:notizia\/[^"'?#]+\.page)/i
  },
  {
    id:'guidonia-determine',city:'guidonia-montecelio',origin:'https://guidonia.halleyweb.it',
    pageUrl:page=>`https://guidonia.halleyweb.it/zf/index.php/atti-amministrativi/determine/index/table-determine-public-page/${page}`,
    detailPattern:/atti-amministrativi\/determine\/dettaglio\/[^"'?#]+/i
  },
  {
    id:'guidonia-ordinanze',city:'guidonia-montecelio',origin:'https://guidonia.halleyweb.it',
    pageUrl:page=>`https://guidonia.halleyweb.it/zf/index.php/atti-amministrativi/ordinanze/index/table-ordinanze-public-page/${page}`,
    detailPattern:/atti-amministrativi\/ordinanze\/dettaglio\/[^"'?#]+/i
  }
];
const TREE_MAX_GEOCODES_PER_RUN=8;
const ROME_GEOCODE_BBOX={west:12.15,south:41.65,east:12.85,north:42.15};
const TREE_GEOCODE_AREAS={
  roma:{label:'Roma',bbox:ROME_GEOCODE_BBOX},
  'guidonia-montecelio':{label:'Guidonia Montecelio',bbox:{west:12.55,south:41.88,east:12.85,north:42.12}}
};

function treeGeocodeArea(city){
  return TREE_GEOCODE_AREAS[String(city||'roma').toLowerCase()]||null
}

function coordinatesInsideTreeArea(longitude,latitude,city){
  const area=treeGeocodeArea(city);
  return Boolean(area)&&Number.isFinite(longitude)&&Number.isFinite(latitude)&&
    longitude>=area.bbox.west&&longitude<=area.bbox.east&&
    latitude>=area.bbox.south&&latitude<=area.bbox.north
}
const TREE_EXCLUDED_SOURCE_PATHS=new Set([
  '/web/it/notizia/chiusure-notturne-via-foro-italico-e-viale-newton.page',
  '/web/it/notizia/pui-tor-bella-monaca-cantiere-ciclabili-verde.page'
]);

function excludedTreeSource(url){
  try{return TREE_EXCLUDED_SOURCE_PATHS.has(new URL(url,TREE_SOURCE_ORIGIN).pathname)}catch{return false}
}

function decodeHtml(value){
  return String(value||'')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
    .replace(/<[^>]+>/g,' ')
    .replace(/&nbsp;|&#160;/gi,' ')
    .replace(/&amp;/gi,'&')
    .replace(/&quot;/gi,'"')
    .replace(/&#39;|&apos;/gi,"'")
    .replace(/&deg;/gi,'°')
    .replace(/&(?:rsquo|lsquo);/gi,"'")
    .replace(/&(?:rdquo|ldquo);/gi,'"')
    .replace(/&ndash;/gi,'–')
    .replace(/&mdash;/gi,'—')
    .replace(/&(agrave|egrave|eacute|igrave|ograve|ugrave);/gi,entity=>({'&agrave;':'à','&egrave;':'è','&eacute;':'é','&igrave;':'ì','&ograve;':'ò','&ugrave;':'ù'}[entity.toLowerCase()]))
    .replace(/&#x([0-9a-f]+);/gi,(_,code)=>String.fromCodePoint(Number.parseInt(code,16)))
    .replace(/&#(\d+);/g,(_,code)=>String.fromCodePoint(Number(code)))
    .replace(/\s+/g,' ')
    .trim()
}

function treeSourceLinks(html,source){
  const links=new Set();
  const pattern=/href=["']([^"']+)["']/gi;
  let match;
  while((match=pattern.exec(html))){
    try{
      const url=new URL(decodeHtml(match[1]),source.origin);
      if(url.origin===source.origin&&source.detailPattern.test(url.pathname+url.search)&&!excludedTreeSource(url))links.add(url.toString())
    }catch{}
  }
  return[...links]
}

function treeLinksSignature(links){
  let hash=2166136261;
  for(const character of links.join('\n')){
    hash^=character.charCodeAt(0);
    hash=Math.imul(hash,16777619)
  }
  return`${links.length}:${(hash>>>0).toString(16)}`
}

function archivePublicationRange(text){
  const dates=[];
  const pattern=/\b(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(20\d{2})\b/gi;
  let match;
  while((match=pattern.exec(text))){
    const date=isoItalianDate(match[1],match[2],match[3]);
    if(date)dates.push(date)
  }
  const numeric=/(?:reg\.?\s*gen\.?\s*\d+\s+del|Data registro generale)\s*(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})/gi;
  while((match=numeric.exec(text))){
    const candidate=`${match[3]}-${String(match[2]).padStart(2,'0')}-${String(match[1]).padStart(2,'0')}`;
    const parsed=new Date(`${candidate}T00:00:00Z`);
    if(!Number.isNaN(parsed.getTime())&&parsed.getUTCDate()===Number(match[1])&&parsed.getUTCMonth()+1===Number(match[2]))dates.push(candidate)
  }
  dates.sort();
  return{earliest:dates[0]||null,latest:dates.at(-1)||null}
}

function italianMonth(value){
  const months={gennaio:1,febbraio:2,marzo:3,aprile:4,maggio:5,giugno:6,luglio:7,agosto:8,settembre:9,ottobre:10,novembre:11,dicembre:12};
  return months[String(value||'').toLowerCase()]||null
}

function sourceDate(text){
  const registry=text.match(/Data registro generale\s*(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})/i);
  if(registry){
    const candidate=`${registry[3]}-${String(registry[2]).padStart(2,'0')}-${String(registry[1]).padStart(2,'0')}`;
    const parsed=new Date(`${candidate}T00:00:00Z`);
    if(!Number.isNaN(parsed.getTime())&&parsed.getUTCDate()===Number(registry[1])&&parsed.getUTCMonth()+1===Number(registry[2]))return candidate
  }
  const match=text.match(/\b(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(20\d{2})\b/i);
  if(match)return`${match[3]}-${String(italianMonth(match[2])).padStart(2,'0')}-${String(match[1]).padStart(2,'0')}`;
  const numeric=text.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})\b/);
  if(!numeric)return null;
  const candidate=`${numeric[3]}-${String(numeric[2]).padStart(2,'0')}-${String(numeric[1]).padStart(2,'0')}`;
  const parsed=new Date(`${candidate}T00:00:00Z`);
  return Number.isNaN(parsed.getTime())||parsed.getUTCDate()!==Number(numeric[1])||parsed.getUTCMonth()+1!==Number(numeric[2])?null:candidate
}

function isoItalianDate(day,month,year){
  const monthNumber=italianMonth(month);
  if(!monthNumber)return null;
  const candidate=`${year}-${String(monthNumber).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  const parsed=new Date(`${candidate}T00:00:00Z`);
  return Number.isNaN(parsed.getTime())||parsed.getUTCDate()!==Number(day)?null:candidate
}

function sourcePublishedDate(html,text){
  const patterns=[
    /(?:property|name)=["'](?:article:published_time|datePublished|date)["'][^>]*content=["'](20\d{2}-\d{2}-\d{2})/i,
    /content=["'](20\d{2}-\d{2}-\d{2})[^"']*["'][^>]*(?:property|name)=["'](?:article:published_time|datePublished|date)["']/i,
    /["']datePublished["']\s*:\s*["'](20\d{2}-\d{2}-\d{2})/i,
    /<time\b[^>]*datetime=["'](20\d{2}-\d{2}-\d{2})/i
  ];
  for(const pattern of patterns){
    const match=html.match(pattern);
    if(match)return match[1]
  }
  const explicit=text.match(/(?:Data di pubblicazione|Pubblicato il)\s*:?\s*(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(20\d{2})/i);
  return explicit?isoItalianDate(explicit[1],explicit[2],explicit[3]):sourceDate(text)
}

function treeExecutionDate(text,published,fallbackToPublication=true){
  const month='(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)';
  const dateField=text.match(/Data (?:di |dell?['’])?(?:esecuzione(?: intervento)?|intervento|inizio(?: lavori)?)\s*:?\s*(.{1,150})/i)?.[1];
  const schedule=dateField||text.match(/(?:interventi|lavori|abbattiment[oi]|piantumazioni)[^.]{0,160}?(?:previsti|programmati|avranno luogo|si svolgeranno|inizieranno|saranno effettuati)[^.]{0,80}/i)?.[0];
  if(schedule){
    const match=schedule.match(new RegExp(`(?:dal|il|nei giorni|a partire dal)?\\s*(\\d{1,2})(?:°|º)?(?:\\s*(?:al|e|–|-)\\s*\\d{1,2})?\\s+${month}(?:\\s+(20\\d{2}))?`,'i'));
    if(match){
      const year=match[3]||published?.slice(0,4);
      const candidate=year?isoItalianDate(match[1],match[2],year):null;
      if(candidate)return candidate
    }
    const iso=schedule.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    const parsed=iso?new Date(`${iso[1]}T00:00:00Z`):null;
    if(parsed&&!Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===iso[1])return iso[1]
  }
  const patterns=[
    new RegExp(`Data (?:di |dell?['’])?(?:esecuzione(?: intervento)?|intervento|inizio(?: lavori)?)\\s*:?\\s*(?:dal|il|a partire dal)?\\s*(\\d{1,2})(?:°|º)?\\s+${month}\\s+(20\\d{2})`,'i'),
    new RegExp(`(?:dal|tra il)\\s+(\\d{1,2})\\s+${month}\\s+(20\\d{2})\\s+(?:al|e il)\\s+\\d{1,2}`,'i'),
    new RegExp(`(?:interventi|lavori|abbattimenti|piantumazioni)[^.]{0,120}?(?:previsti|programmati|avranno luogo|si svolgeranno|inizieranno)[^.]{0,80}?(?:dal|il|a partire dal)\\s+(\\d{1,2})\\s+${month}\\s+(20\\d{2})`,'i'),
    new RegExp(`(?:entro(?: il)?|fino al|nella giornata di|il giorno)\\s+(?:(?:lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)\\s+)?(\\d{1,2})\\s+${month}\\s+(20\\d{2})`,'i')
  ];
  for(const pattern of patterns){
    const match=text.match(pattern);
    if(!match)continue;
    const candidate=isoItalianDate(match[1],match[2],match[3]);
    if(candidate)return candidate
  }
  const numeric=text.match(/Data (?:di |dell?['’])?(?:esecuzione(?: intervento)?|intervento|inizio(?: lavori)?)\s*:?\s*(?:dal|il|a partire dal)?\s*(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})/i);
  if(numeric){
    const candidate=`${numeric[3]}-${String(numeric[2]).padStart(2,'0')}-${String(numeric[1]).padStart(2,'0')}`;
    const parsed=new Date(`${candidate}T00:00:00Z`);
    if(!Number.isNaN(parsed.getTime())&&parsed.getUTCDate()===Number(numeric[1])&&parsed.getUTCMonth()+1===Number(numeric[2]))return candidate
  }
  const scheduledNumeric=text.match(/(?:dal|a partire dal|con decorrenza)\s*(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})/i);
  if(scheduledNumeric){
    const candidate=`${scheduledNumeric[3]}-${String(scheduledNumeric[2]).padStart(2,'0')}-${String(scheduledNumeric[1]).padStart(2,'0')}`;
    const parsed=new Date(`${candidate}T00:00:00Z`);
    if(!Number.isNaN(parsed.getTime())&&parsed.getUTCDate()===Number(scheduledNumeric[1])&&parsed.getUTCMonth()+1===Number(scheduledNumeric[2]))return candidate
  }
  return fallbackToPublication?published:null
}

function treeLocationBlocks(text){
  const starts=[...text.matchAll(/\bUbicazione\s*:\s*/gi)];
  if(starts.length<2)return[];
  return starts.map((match,index)=>{
    const start=match.index;
    const end=starts[index+1]?.index??text.length;
    const block=text.slice(start,end).trim();
    const location=block.match(/^Ubicazione\s*:\s*(.{2,240}?)(?=\s+(?:Caratteristiche botaniche|Ragioni che hanno condotto|Data (?:di |dell?['’])?(?:esecuzione|intervento)|Modalità|Bersaglio|$))/i)?.[1]
      ?.trim().replace(/[,:;\s]+$/,'');
    return location?{location,block}:null
  }).filter(Boolean)
}

function titleFromHtml(html){
  const article=html.search(/<article\b/i);
  if(article>=0){
    const headings=[...html.slice(0,article).matchAll(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/gi)];
    if(headings.length)return decodeHtml(headings.at(-1)[1]).slice(0,300)
  }
  const h1=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const title=html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  return decodeHtml(h1?.[1]||title?.[1]||'Evento arboreo Roma Capitale').slice(0,300)
}

function treeQuantity(text){
  const botanicalSections=[...text.matchAll(
    /Caratteristiche botaniche\s*:?\s*([\s\S]*?)(?=\s+(?:Ragioni che hanno condotto|Data (?:di |dell?['’])?(?:esecuzione|intervento)|Modalità|Bersaglio|Ubicazione\s*:)|$)/gi
  )].map(match=>match[1]);
  const values=[];
  const numbered=/(?:\bn\.?|n°)\s*(\d{1,5})\s+(?![°^])/gi;
  let match;
  for(const section of botanicalSections){
    while((match=numbered.exec(section)))values.push(Number(match[1]))
  }
  if(values.length)return values.reduce((sum,value)=>sum+value,0);
  const plain=text.match(/\b(\d{1,5})\s+(?:nuov[ei]\s+)?(?:alber(?:i|ature)|esemplari|piante|piantumazioni)\b/i);
  return plain?Number(plain[1]):null
}

function treeLocations(text){
  return[...new Set([...text.matchAll(
    /Ubicazione\s*:\s*(.{2,180}?)(?=\s+(?:Caratteristiche botaniche|Ragioni che hanno condotto|Data di esecuzione|Ubicazione\s*:)|$)/gi
  )]
    .map(match=>String(match[1]||'').trim().replace(/[,:;\s]+$/,''))
    .filter(Boolean))]
}

function treeGeocodeQuery(locationName){
  return String(locationName||'')
    .replace(/\bP\.?\s*co\b/gi,'Parco')
    .replace(/\bP\.?\s*zza\b/gi,'Piazza')
    .replace(/\bP\.?\s*za\b/gi,'Piazza')
    .replace(/\bP\.?\s*le\b/gi,'Piazzale')
    .replace(/\bV\.?\s*le\b/gi,'Viale')
    .replace(/\bL\.?\s*go\b/gi,'Largo')
    .replace(/\bpiazza Cinquecento\b/gi,'Piazza dei Cinquecento')
    .replace(/\bMacchiaveli\b/gi,'Machiavelli')
    .replace(/\bvia C\.\s*Colombo\b/gi,'Via Cristoforo Colombo')
    .replace(/\bviale Marconi\b/gi,'Viale Guglielmo Marconi')
}

function treeGeocodeQueries(locationName){
  const expanded=treeGeocodeQuery(locationName);
  const stripped=expanded.replace(/^(?:Parco|Piazza|Piazzale|Viale|Largo)\s+/i,'').trim();
  const parts=expanded.split(/\s+[–—]\s+/).map(value=>value.trim()).filter(Boolean);
  const areaStripped=expanded.replace(/^area verde\s+(?:svincolo\s+)?/i,'').trim();
  const intersection=areaStripped.match(/^(.+?)\s+incrocio\s+(.+)$/i);
  const aliases=[];
  if(/^Parco Corto Maltese$/i.test(expanded))aliases.push('Parco Corto Maltese, Via Gianluigi Bonelli');
  if(/^Parco Agnelli$/i.test(expanded))aliases.push('Parco Agnelli, Via Elio Vittorini');
  if(intersection)aliases.push(`${intersection[1]} & ${intersection[2]}`,`${intersection[1]}, ${intersection[2]}`,intersection[1],intersection[2]);
  const preferredParts=parts.length>1?[...parts].reverse():[];
  return[...new Set([...aliases,...preferredParts,expanded,areaStripped,stripped].filter(Boolean))]
}

function treePageSourceKey(url,city){
  const parsed=new URL(url);
  if(city==='guidonia-montecelio'){
    const act=parsed.pathname.match(/\/atti-amministrativi\/(determine|ordinanze)\/dettaglio\/.*?\/atto\/([^/]+)/i);
    if(act)return`guidonia-${act[1].toLowerCase()}-${act[2]}`
  }
  return parsed.searchParams.get('contentId')||parsed.pathname
}

function treeMixedLocations(text){
  const structured=treeLocations(text);
  if(structured.length)return structured;
  const pattern=/\b((?:via|viale|piazza|piazzale|largo|parco|villa|giardini?|corso|vicolo|lungotevere)\s+[^,:;\n]{2,160}?)(?=\s*\(\d+\)|:|,|;|\n|\s+(?:sono|saranno|verranno|si procederà|è previsto)|$)/gi;
  return[...new Set([...text.matchAll(pattern)].map(match=>match[1].trim().replace(/[.\s]+$/,'')))].filter(Boolean)
}

function treeMixedScopes(html){
  const paragraphs=[...html.matchAll(/<(p|li|h[2-6])\b[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map(match=>decodeHtml(match[2])).filter(text=>text&&!/^(?:Data di pubblicazione|Pubblicato il|Cliccare sulla foto)/i.test(text));
  if(!paragraphs.length)paragraphs.push(decodeHtml(html));
  const scopes=[];
  for(const text of paragraphs){
    const planting=/piantum|mess[aei]\s+a dimora|nuov[ei]\s+alber/i.test(text);
    const cut=/abbattiment|alber[oi]\s+abbattut/i.test(text);
    const explicit=planting&&cut?'unknown':planting?'planting':cut?(/potatur/i.test(text)?'pruning_or_decrement':'decrement'):null;
    if(!explicit&&!scopes.length)continue;
    if(explicit&&explicit!==scopes.at(-1)?.eventType)scopes.push({eventType:explicit,parts:[]});
    scopes.at(-1).parts.push(text)
  }
  return scopes.map(scope=>{
    const text=scope.parts.join('\n');
    const locations=treeMixedLocations(text);
    const list=scope.parts.filter(part=>/^(?:Via|Viale|Piazza|Piazzale|Parco|Villa|Largo)\s/i.test(part));
    const counts=list.map(part=>part.match(/\((\d+)\)\s*:/)?.[1]);
    const quantity=['unknown','pruning_or_decrement'].includes(scope.eventType)?null:list.length
      ?counts.every(value=>value!==undefined)?counts.reduce((sum,value)=>sum+Number(value),0):null
      :treeQuantity(text);
    return{...scope,text,locations,quantity}
  }).sort((a,b)=>['decrement','pruning_or_decrement','planting','unknown'].indexOf(a.eventType)-['decrement','pruning_or_decrement','planting','unknown'].indexOf(b.eventType))
}

function classifyTreePage(html,url,city='roma'){
  if(excludedTreeSource(url))return null;
  const articleHtml=html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1]||html;
  const text=decodeHtml(articleHtml);
  if(!/alber|arbore|piantum|messa a dimora|abbattiment/i.test(text))return null;
  const published=sourcePublishedDate(html,text);
  const fallbackEventDate=treeExecutionDate(text,published,false);
  const hasPlanting=/piantum|mess[aei]\s+a dimora|nuov[ei]\s+alber/i.test(text);
  const hasCut=/abbattiment|alber[oi]\s+abbattut/i.test(text);
  const eventType=hasPlanting&&!hasCut?'planting':hasCut&&!hasPlanting?(/potatur/i.test(text)?'pruning_or_decrement':'decrement'):'unknown';
  const mixed=hasPlanting&&hasCut;
  if(eventType==='unknown'&&!mixed)return null;
  const locationBlocks=treeLocationBlocks(text);
  const structuredNotice=/\/informazione-di-servizio\.page/i.test(url)||locationBlocks.length>0;
  const baseSourceKey=treePageSourceKey(url,city);
  const blocks=locationBlocks;
  const scopes=mixed?treeMixedScopes(articleHtml):blocks.length?blocks.map(({location,block})=>({locations:[location],text:block})):[{locations:treeLocations(text),text}];
  const typeCounts={};
  return scopes.map((scope,index)=>{
    const scopeType=scope.eventType||eventType;
    const eventDate=treeExecutionDate(scope.text,mixed?published:fallbackEventDate,false);
    const year=Number(eventDate?.slice(0,4)||published?.slice(0,4));
    if(!Number.isInteger(year)||year<2022)return null;
    const detectedQuantity=mixed?scope.quantity:treeQuantity(scope.text);
    const locations=scope.locations;
    const locationName=(locations[0]||(city==='roma'?'Roma':'Guidonia Montecelio')).slice(0,180);
    const futureDated=Boolean(eventDate&&eventDate>new Date().toISOString().slice(0,10));
    const planned=futureDated||/saranno?\s+(?:messi|effettuat|abbattut)|(?:sarà|verrà|verranno?)\s+(?:mess[oa]|effettuat[oa]|abbattut[oa])|si procederà|effettuerà|in previsione|programmat[aeio]|previst[aeio]/i.test(scope.text);
    // Un avviso programmato non è un consuntivo: la quantità può non essere ancora nota.
    if(!mixed&&!structuredNotice&&!Number.isFinite(detectedQuantity)&&!planned)return null;
    const executed=/sono stati effettuati|intervento eseguito|sono stati messi a dimora|già (?:messi a dimora|piantati)|data (?:di |dell?['’])?esecuzione/i.test(scope.text);
    const documentedScope=structuredNotice&&locations.length>=1&&scopeType!=='unknown';
    const completed=!mixed&&!planned&&executed&&documentedScope;
    const status=planned?'planned':completed?(scopeType==='decrement'?'emergency_completed':'completed'):'reported';
    const quantity=scopeType==='pruning_or_decrement'?null:mixed?detectedQuantity:documentedScope||!structuredNotice?detectedQuantity:null;
    const validation=completed&&Number.isFinite(quantity)?'automatic_confirmed':'automatic_pending';
    typeCounts[scopeType]=(typeCounts[scopeType]||0)+1;
    const suffix=mixed?`${scopeType}${typeCounts[scopeType]>1?`-${typeCounts[scopeType]}`:''}`:String(index+1);
    return{
      sourceKey:index?`${baseSourceKey}--${suffix}`:baseSourceKey,sourceGroupKey:baseSourceKey,city,
      year,eventDate,locationName,locations,eventType:scopeType,
      district:(scope.text.match(/\bMunicipio\s+([IVXLCDM]+|\d{1,2})\b/i)||text.match(/\bMunicipio\s+([IVXLCDM]+|\d{1,2})\b/i))?.[0]||null,
      quantity:Number.isFinite(quantity)?quantity:null,status,validation,
      title:titleFromHtml(html),sourceUrl:url,sourcePublishedAt:published,
      rawExcerpt:scope.text.slice(0,1000)
    }
  }).filter(Boolean)
}

const TREE_CALENDAR_PAGES=Array.from({length:15},(_,index)=>({
  municipality:index+1,url:`${TREE_SOURCE_ORIGIN}/web/it/scheda-servizi.page?contentId=INF1520290&pagina=${index+2}`
}));

function calendarDates(text){
  return [...text.matchAll(/\b(\d{1,2})[.\/](\d{1,2})[.\/](20\d{2}|\d{2})\b/g)].map(match=>{
    const year=match[3].length===2?`20${match[3]}`:match[3];
    const iso=`${year}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`;
    return !Number.isNaN(Date.parse(iso))&&new Date(`${iso}T00:00:00Z`).toISOString().slice(0,10)===iso?iso:null
  });
}

async function parseTreeCalendar(html,url,municipality,now=new Date()){
  const today=now.toISOString().slice(0,10),year=now.getUTCFullYear();
  const events=[],diagnostic={rows:0,invalidDates:0,skippedOtherWork:0,skippedPast:0};
  for(const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
    const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(match=>match[1]);
    if(cells.length!==4)continue;
    diagnostic.rows++;
    const [dateText,address,type,act]=cells.map(decodeHtml);
    const planting=/piantum|mess[aei]\s+a\s+dimora/i.test(type);
    const cut=/abbattiment/i.test(type);
    if(!planting&&!cut){diagnostic.skippedOtherWork++;continue}
    const dates=calendarDates(dateText);
    const eventDate=dates.length===1&&/fino|proroga/i.test(dateText)?null:dates[0];
    const eventEndDate=dates.at(-1);
    if(!dates.length||dates.some(date=>!date)||(eventDate&&eventEndDate<eventDate)){
      diagnostic.invalidDates++;continue
    }
    // Import active and upcoming work, retaining the actual cross-year interval.
    if(eventEndDate<today||(eventDate||eventEndDate)>`${year}-12-31`){diagnostic.skippedPast++;continue}
    const eventType=planting&&!cut?'planting':cut&&!planting&&/potatur/i.test(type)?'pruning_or_decrement':cut&&!planting&&!/eventual|e\s*\/\s*o/i.test(type)?'decrement':'unknown';
    const links=[...cells[3].matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map(match=>{
      try{const target=new URL(match[1].replace(/&amp;/g,'&'),url);return target.origin===TREE_SOURCE_ORIGIN?target.href:null}catch{return null}
    }).filter(Boolean);
    const sourceUrl=links.at(-1)||url; // The latest linked ordinance includes any extension.
    const identity=`${municipality}|${links[0]||act}|${address.toLowerCase().replace(/\s+/g,' ').trim()}`;
    const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity)))].map(value=>value.toString(16).padStart(2,'0')).join('').slice(0,24);
    const locations=/^(?:(?:diverse|varie|tutte le)\s+strade|elencate?\b|come da allegato)/i.test(address)?[]:address.split(/(?:\s+e\s+|,\s*)(?=(?:via|viale|piazza|piazzale|largo|lungotevere|parco)\b)/i).map(value=>value.trim()).filter(Boolean);
    events.push({sourceKey:`roma-calendar-${municipality}-${hash}`,city:'roma',year:Number((eventDate||eventEndDate).slice(0,4)),
      eventDate:eventDate||null,eventEndDate,sourceKind:'calendar',calendarUrl:url,
      locations,locationName:locations[0]||'Roma',district:`Municipio ${municipality}`,
      eventType,quantity:['unknown','pruning_or_decrement'].includes(eventType)?null:treeQuantity(type),status:'planned',validation:'automatic_pending',
      title:`Municipio ${municipality}: ${type} · ${address}`,sourceUrl,sourcePublishedAt:null,
      rawExcerpt:`Periodo lavori: ${dateText}\nLocalità: ${address}\nIntervento: ${type}\nAtto: ${act}`.slice(0,5000)})
  }
  return{events,diagnostic}
}

async function syncTreeCalendars(env){
  if(!env.TREE_DB)throw new Error('Binding D1 TREE_DB non configurato');
  const db=env.TREE_DB,now=new Date().toISOString(),sources=[],events=[];
  // A separate invocation: <=15 external HTML requests, batched D1 writes, no geocoder.
  for(let start=0;start<TREE_CALENDAR_PAGES.length;start+=3){
    const results=await Promise.all(TREE_CALENDAR_PAGES.slice(start,start+3).map(async page=>{
      try{
        const response=await fetch(page.url,{headers:{Accept:'text/html','User-Agent':'A.R.I.A. municipal-tree-calendar/0.11'}});
        if(!response.ok)throw new Error(`HTTP ${response.status}`);
        const result=await parseTreeCalendar(await response.text(),page.url,page.municipality);
        if(!result.diagnostic.rows)throw new Error('Tabella del calendario non riconosciuta');
        return{...page,...result}
      }catch(error){return{...page,error:String(error.message||error)}}
    }));
    for(const result of results){sources.push({...result,events:result.events?.length||0});events.push(...(result.events||[]))}
  }
  const unique=[...new Map(events.map(event=>[event.sourceKey,event])).values()];
  // Conflicts use the same preservation rules as notices, including manual exclusions.
  if(unique.length)await db.batch(unique.map(event=>treeEventUpsertStatement(db,event,now)));
  const errors=sources.filter(source=>source.error).length;
  await db.prepare('INSERT INTO tree_calendar_sync_runs(completed_at,events,errors,detail_json) VALUES(?,?,?,?)').bind(now,unique.length,errors,JSON.stringify(sources)).run();
  return{ok:errors===0,events:unique.length,errors,sources,completedAt:now}
}

function treeEventExecutionDate(row){
  if(row.source_kind==='calendar'||/^manual_/.test(row.validation||''))return row.event_date||null;
  // Older automatic records may contain the old publication-date fallback.
  if(row.event_date&&row.event_date===row.source_published_at)return treeExecutionDate(row.raw_excerpt||'',row.source_published_at,false);
  return row.event_date||null
}

async function removeExcludedTreeEvents(db){
  const statements=[];
  for(const path of TREE_EXCLUDED_SOURCE_PATHS){
    statements.push(db.prepare('DELETE FROM tree_location_overrides WHERE source_key=?').bind(path));
    statements.push(db.prepare('DELETE FROM tree_location_reports WHERE source_key=?').bind(path));
    statements.push(db.prepare('DELETE FROM tree_events WHERE source_key=? OR source_url=?').bind(path,`${TREE_SOURCE_ORIGIN}${path}`))
  }
  const results=statements.length?await db.batch(statements):[];
  return results.reduce((sum,result,index)=>index%3===2?sum+Number(result?.meta?.changes||0):sum,0)
}

async function treeArchiveHtml(source,page,cache){
  const url=source.pageUrl(page);
  if(cache.has(url))return cache.get(url);
  const response=await fetch(url,{headers:{Accept:'text/html','User-Agent':'A.R.I.A. environmental-data-indexer/1.0'}});
  if(!response.ok)throw new Error(`HTTP ${response.status}`);
  const html=await response.text();
  cache.set(url,html);
  return html
}

async function recentTreePages(cache,sequence=0){
  const links=[],errors=[];
  for(const source of TREE_ARCHIVE_SOURCES){
    try{
      const html=await treeArchiveHtml(source,1,cache);
      const pageLinks=treeSourceLinks(html,source);
      const selected=new Set(pageLinks.slice(0,2));
      for(let index=0;index<pageLinks.length&&selected.size<4;index++)selected.add(pageLinks[(sequence*2+index)%pageLinks.length]);
      for(const url of selected)links.push({url,city:source.city,sourceId:source.id})
    }catch(error){errors.push({sourceId:source.id,error:String(error.message||error)})}
  }
  return{links,errors}
}

async function discoverTreePages(db,limit=TREE_MAX_PAGES_PER_RUN,cache=new Map()){
  const year=new Date().getUTCFullYear();
  const links=[];
  const sources=[];
  const cursorUpdates=[];
  const sourceStates=[];
  for(const [index,source] of TREE_ARCHIVE_SOURCES.entries()){
    const cursor=await db.prepare('SELECT next_page,next_link_offset,page_signature,scan_year,scan_complete,completed_year,last_scanned_at FROM tree_source_cursors WHERE source_id=?')
      .bind(source.id).first();
    sourceStates.push({source,cursor,index})
  }
  sourceStates.sort((a,b)=>
    String(a.cursor?.last_scanned_at||'').localeCompare(String(b.cursor?.last_scanned_at||''))||a.index-b.index
  );
  for(const {source,cursor} of sourceStates){
    const continuing=Number(cursor?.scan_year)===year&&!Number(cursor?.scan_complete);
    const page=continuing?Math.max(1,Number(cursor?.next_page)||1):1;
    const storedLinkOffset=continuing?Math.max(0,Number(cursor?.next_link_offset)||0):0;
    const remaining=limit-links.length;
    if(remaining<=0){
      sources.push({sourceId:source.id,city:source.city,page,links:0,deferred:true,scanComplete:Number(cursor?.completed_year)===year});
      continue
    }
    let html;
    try{html=await treeArchiveHtml(source,page,cache)}catch(error){
      sources.push({sourceId:source.id,city:source.city,page,error:String(error.message||error),scanComplete:false});
      continue
    }
    const pageLinks=treeSourceLinks(html,source);
    const pageSignature=treeLinksSignature(pageLinks);
    const pageChanged=storedLinkOffset>0&&cursor?.page_signature!==pageSignature;
    const linkOffset=pageChanged?0:storedLinkOffset;
    const range=archivePublicationRange(decodeHtml(html));
    const availableLinks=pageLinks.slice(linkOffset);
    const selectedLinks=availableLinks.slice(0,remaining);
    const pageConsumed=selectedLinks.length===availableLinks.length;
    const archiveEnd=pageLinks.length===0||Boolean(range.latest&&Number(range.latest.slice(0,4))<year);
    const scanComplete=pageConsumed&&archiveEnd;
    const nextPage=pageConsumed?(scanComplete?1:page+1):page;
    const nextLinkOffset=pageConsumed?0:linkOffset+selectedLinks.length;
    const nextPageSignature=pageConsumed?null:pageSignature;
    for(const url of selectedLinks)links.push({url,city:source.city,sourceId:source.id});
    const sourceResult={
      sourceId:source.id,city:source.city,page,links:selectedLinks.length,totalLinks:pageLinks.length,
      linkOffset,partial:!pageConsumed,pageChanged,
      earliestPublication:range.earliest,latestPublication:range.latest,
      scanComplete:Number(cursor?.completed_year)===year,cursorAdvanced:false
    };
    sources.push(sourceResult);
    cursorUpdates.push({
      sourceId:source.id,city:source.city,page,year,scanComplete,nextPage,nextLinkOffset,nextPageSignature,
      earliestPublication:range.earliest,
      previouslyComplete:Number(cursor?.completed_year)===year,
      sourceResult
    })
  }
  return{links,sources,cursorUpdates}
}

async function persistTreeSourceCursors(db,cursorUpdates,failedSourceIds=new Set()){
  let advanced=0;
  for(const update of cursorUpdates){
    if(failedSourceIds.has(update.sourceId)){
      update.sourceResult.cursorAdvanced=false;
      update.sourceResult.scanComplete=update.previouslyComplete;
      continue
    }
    const now=new Date().toISOString();
    await db.prepare(`
      INSERT INTO tree_source_cursors(source_id,city,next_page,next_link_offset,page_signature,scan_year,scan_complete,completed_year,earliest_publication,last_scanned_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(source_id) DO UPDATE SET
        city=excluded.city,next_page=excluded.next_page,next_link_offset=excluded.next_link_offset,page_signature=excluded.page_signature,scan_year=excluded.scan_year,
        scan_complete=excluded.scan_complete,earliest_publication=excluded.earliest_publication,
        completed_year=CASE
          WHEN excluded.scan_complete=1 THEN excluded.scan_year
          WHEN tree_source_cursors.scan_year=excluded.scan_year THEN tree_source_cursors.completed_year
          ELSE NULL
        END,
        last_scanned_at=excluded.last_scanned_at,updated_at=excluded.updated_at
    `).bind(
      update.sourceId,update.city,update.nextPage,update.nextLinkOffset,update.nextPageSignature,update.year,
      update.scanComplete?1:0,update.scanComplete?update.year:null,
      update.earliestPublication,now,now
    ).run();
    update.sourceResult.cursorAdvanced=true;
    update.sourceResult.scanComplete=update.scanComplete||update.previouslyComplete;
    advanced++
  }
  return advanced
}

async function staleTreePages(db,limit=20){
  const result=await db.prepare(`
    SELECT source_url,city FROM tree_events
    WHERE source_kind!='calendar' AND validation NOT IN ('manual_confirmed','manual_rejected') AND (source_url LIKE 'https://www.comune.roma.it/web/it/%'
       OR source_url LIKE 'https://guidonia.halleyweb.it/%')
    ORDER BY last_checked_at ASC, id ASC LIMIT ?
  `).bind(limit).all();
  return(result.results||[]).map(row=>({url:row.source_url,city:row.city})).filter(item=>item.url)
}

async function upsertTreeEvent(db,event,now){
  const existing=await db.prepare('SELECT id,validation FROM tree_events WHERE source_key = ?').bind(event.sourceKey).first();
  if(existing?.validation==='manual_rejected')return 'ignored';
  if(!existing&&event.sourceUrl){
    const split=await db.prepare("SELECT source_key FROM tree_events WHERE source_url=? AND (split_parent=1 OR validation='manual_rejected') LIMIT 1").bind(event.sourceUrl).first();
    if(split)return 'ignored';
  }
  await treeEventUpsertStatement(db,event,now).run();
  return existing?'updated':'inserted'
}

function treeEventUpsertStatement(db,event,now){
  return db.prepare(`
    INSERT INTO tree_events (
      source_key,city,year,event_date,location_name,locations_json,district,event_type,quantity,status,
      validation,title,source_url,source_published_at,first_seen_at,last_checked_at,
      raw_excerpt,updated_at,event_end_date,source_kind,calendar_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(source_key) DO UPDATE SET
      year=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.year ELSE excluded.year END,
      event_end_date=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.event_end_date ELSE excluded.event_end_date END,
      source_kind=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.source_kind ELSE excluded.source_kind END,
      calendar_url=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.calendar_url ELSE excluded.calendar_url END,
      event_date=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.event_date ELSE excluded.event_date END,
      latitude=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.latitude WHEN COALESCE(tree_events.locations_json,'')!=excluded.locations_json THEN NULL ELSE tree_events.latitude END,
      longitude=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.longitude WHEN COALESCE(tree_events.locations_json,'')!=excluded.locations_json THEN NULL ELSE tree_events.longitude END,
      geocode_precision=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.geocode_precision WHEN COALESCE(tree_events.locations_json,'')!=excluded.locations_json THEN NULL ELSE tree_events.geocode_precision END,
      geocode_label=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.geocode_label WHEN COALESCE(tree_events.locations_json,'')!=excluded.locations_json THEN NULL ELSE tree_events.geocode_label END,
      geocoded_at=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.geocoded_at WHEN COALESCE(tree_events.locations_json,'')!=excluded.locations_json THEN NULL ELSE tree_events.geocoded_at END,
      location_points_json=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.location_points_json WHEN COALESCE(tree_events.locations_json,'')!=excluded.locations_json THEN NULL ELSE tree_events.location_points_json END,
      location_name=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.location_name ELSE excluded.location_name END,
      locations_json=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.locations_json ELSE excluded.locations_json END,
      district=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.district ELSE excluded.district END,
      event_type=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.event_type ELSE excluded.event_type END,
      quantity=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.quantity ELSE excluded.quantity END,
      status=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.status ELSE excluded.status END,
      validation=CASE
        WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.validation
        ELSE excluded.validation
      END,
      title=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.title ELSE excluded.title END,
      source_url=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.source_url ELSE excluded.source_url END,
      source_published_at=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.source_published_at ELSE excluded.source_published_at END,
      last_checked_at=excluded.last_checked_at,
      raw_excerpt=CASE WHEN tree_events.validation IN ('manual_confirmed','manual_rejected') THEN tree_events.raw_excerpt ELSE excluded.raw_excerpt END,
      updated_at=excluded.updated_at
  `).bind(
    event.sourceKey,event.city||'roma',event.year,event.eventDate,event.locationName,JSON.stringify(event.locations),event.district??null,event.eventType,
    event.quantity,event.status,event.validation,event.title,event.sourceUrl,
    event.sourcePublishedAt,now,now,event.rawExcerpt,now,event.eventEndDate||null,event.sourceKind||'notice',event.calendarUrl||null
  );
}

function wait(milliseconds){
  return new Promise(resolve=>setTimeout(resolve,milliseconds))
}

async function geocodePendingTreeEvents(db,sourceKey=null,maxAttempts=TREE_MAX_GEOCODES_PER_RUN){
  const pending=await db.prepare(`
    SELECT source_key,city,location_name,locations_json,location_points_json,geocoded_at FROM tree_events
    WHERE city IN ('roma','guidonia-montecelio') AND location_name!='Roma' AND validation!='manual_rejected'
      AND (geocoded_at IS NULL OR (validation='manual_confirmed' AND longitude IS NULL
        ${sourceKey?'':"AND datetime(geocoded_at)<datetime('now','-1 day')"}))
      ${sourceKey?'AND source_key=?':''}
    ORDER BY CASE WHEN validation='manual_confirmed' AND geocoded_at IS NULL THEN 0 WHEN geocoded_at IS NULL THEN 1 ELSE 2 END,first_seen_at ASC LIMIT ?
  `).bind(...(sourceKey?[sourceKey,maxAttempts]:[maxAttempts])).all();
  let geocoded=0,rejected=0,attempted=0;
  for(const [index,row] of (pending.results||[]).entries()){
    const area=TREE_GEOCODE_AREAS[row.city]||TREE_GEOCODE_AREAS.roma;
    const locations=JSON.parse(row.locations_json||'null')||[row.location_name];
    const points=JSON.parse(row.location_points_json||'null')||Array(locations.length).fill(null);
    for(let locationIndex=0;locationIndex<locations.length&&attempted<maxAttempts;locationIndex+=1){
      if(points[locationIndex]?.geometryChecked&&(points[locationIndex]?.coordinates||!row.geocoded_at))continue;
      if(attempted||index)await wait(1100);
      attempted+=1;
      try{
        let match=null,latitude=null,longitude=null,inside=false;
        for(const [candidateIndex,candidate] of treeGeocodeQueries(locations[locationIndex]).entries()){
          if(candidateIndex)await wait(1100);
          const url=new URL('https://nominatim.openstreetmap.org/search');
          url.searchParams.set('format','jsonv2');
          url.searchParams.set('limit','1');
          url.searchParams.set('countrycodes','it');
          url.searchParams.set('polygon_geojson','1');
          url.searchParams.set('viewbox',`${area.bbox.west},${area.bbox.north},${area.bbox.east},${area.bbox.south}`);
          url.searchParams.set('bounded','1');
          url.searchParams.set('q',`${candidate}, ${area.label}, Italia`);
          const response=await fetch(url,{headers:{Accept:'application/json','User-Agent':'A.R.I.A. environmental-data-indexer/0.8 (https://fabzip.github.io/qualita-aria/)','Referer':'https://fabzip.github.io/qualita-aria/'}});
          if(!response.ok)throw new Error(`Geocoding HTTP ${response.status}`);
          match=(await response.json())?.[0]||null;
          latitude=Number(match?.lat);longitude=Number(match?.lon);
          inside=Number.isFinite(latitude)&&Number.isFinite(longitude)&&longitude>=area.bbox.west&&longitude<=area.bbox.east&&latitude>=area.bbox.south&&latitude<=area.bbox.north;
          if(inside)break
        }
        const geometry=['LineString','MultiLineString','Polygon','MultiPolygon'].includes(match?.geojson?.type)?match.geojson:null;
        points[locationIndex]={coordinates:inside?[longitude,latitude]:null,precision:inside?'address':'unresolved',label:String(match?.display_name||'').slice(0,300),geometry:inside?geometry:null,geometryChecked:true};
        if(inside)geocoded++;else rejected++
      }catch{
        // Un errore di rete non è una località irrisolvibile: riprovare al prossimo passaggio.
        points[locationIndex]={coordinates:null,precision:'unresolved',label:'',geometry:null,geometryChecked:false};
        rejected++
      }
    }
    const complete=points.length===locations.length&&points.every(point=>point?.geometryChecked);
    const firstResolved=points.find(point=>Array.isArray(point?.coordinates));
    await db.prepare(`UPDATE tree_events SET latitude=?,longitude=?,geocode_precision=?,geocode_label=?,location_points_json=?,geocoded_at=? WHERE source_key=?`)
      .bind(firstResolved?.coordinates?.[1]??null,firstResolved?.coordinates?.[0]??null,firstResolved?.precision||'unresolved',firstResolved?.label||'',JSON.stringify(points),complete?new Date().toISOString():null,row.source_key).run();
    if(attempted>=maxAttempts)break
  }
  return{geocoded,rejected,attempted,pending:(pending.results||[]).length}
}

async function refreshTreeSources(env){
  if(!env.TREE_DB)throw new Error('Binding D1 TREE_DB non configurato');
  const startedAt=new Date().toISOString();
  const run=await env.TREE_DB.prepare(
    "INSERT INTO tree_sync_runs(started_at,status) VALUES (?,'running') RETURNING id"
  ).bind(startedAt).first();
  let discovered=0,inserted=0,updated=0,errors=0,excludedRemoved=0,futureEventsFound=0;
  let archiveSources=[];
  try{
    excludedRemoved=await removeExcludedTreeEvents(env.TREE_DB);
    const archiveCache=new Map();
    const recent=await recentTreePages(archiveCache,Number(run.id));
    const [discovery,staleLinks]=await Promise.all([
      discoverTreePages(env.TREE_DB,TREE_MAX_PAGES_PER_RUN-recent.links.length-8,archiveCache),
      staleTreePages(env.TREE_DB,8)
    ]);
    errors+=recent.errors.length+discovery.sources.filter(source=>source.error).length;
    archiveSources=discovery.sources;
    const byUrl=new Map();
    [...recent.links,...discovery.links,...staleLinks].forEach(item=>{
      if(!item?.url)return;
      const existing=byUrl.get(item.url);
      if(existing){
        if(item.sourceId&&!existing.sourceIds.includes(item.sourceId))existing.sourceIds.push(item.sourceId)
      }else byUrl.set(item.url,{...item,sourceIds:item.sourceId?[item.sourceId]:[]})
    });
    const links=[...byUrl.values()].slice(0,TREE_MAX_PAGES_PER_RUN);
    const failedSourceIds=new Set();
    discovered=links.length;
    for(const item of links){
      try{
        const link=item.url;
        const response=await fetch(link,{headers:{Accept:'text/html','User-Agent':'A.R.I.A. environmental-data-indexer/1.0'}});
        if(!response.ok)throw new Error(`HTTP ${response.status}`);
        const events=classifyTreePage(await response.text(),link,item.city||'roma')||[];
        for(const event of events){
          const action=await upsertTreeEvent(env.TREE_DB,event,new Date().toISOString());
          if(action==='inserted')inserted++;else updated++
          if(event.eventDate&&event.eventDate>startedAt.slice(0,10)&&event.eventDate<=`${new Date().getUTCFullYear()}-12-31`)futureEventsFound++
        }
      }catch{
        errors++;
        item.sourceIds.forEach(sourceId=>failedSourceIds.add(sourceId))
      }
    }
    await persistTreeSourceCursors(env.TREE_DB,discovery.cursorUpdates,failedSourceIds);
    const geocoding=await geocodePendingTreeEvents(env.TREE_DB);
    await env.TREE_DB.prepare(`UPDATE tree_sync_runs SET completed_at=?,status='completed',discovered=?,inserted=?,updated=?,errors=? WHERE id=?`)
      .bind(new Date().toISOString(),discovered,inserted,updated,errors,run.id).run();
    return{
      ok:true,discovered,inserted,updated,excludedRemoved,errors,geocoding,
      archivePagesScanned:archiveSources.length,
      archiveSources,
      scanComplete:archiveSources.length===TREE_ARCHIVE_SOURCES.length&&archiveSources.every(source=>source.scanComplete),
      futureEventsFound,
      recentPagesChecked:recent.links.length,recentSourceErrors:recent.errors,
      scanThrough:`${new Date().getUTCFullYear()}-12-31`,
      startedAt,completedAt:new Date().toISOString()
    }
  }catch(error){
    await env.TREE_DB.prepare(`UPDATE tree_sync_runs SET completed_at=?,status='failed',discovered=?,inserted=?,updated=?,errors=?,detail=? WHERE id=?`)
      .bind(new Date().toISOString(),discovered,inserted,updated,errors+1,String(error?.message||error).slice(0,500),run.id).run();
    throw error
  }
}

async function treeEventsResponse(env,cors,url){
  if(!env.TREE_DB)return json({error:'Archivio arboreo dinamico non configurato'},503,{...cors,'Cache-Control':'no-store'});
  const city=String(url.searchParams.get('city')||'roma').toLowerCase();
  const year=Number(url.searchParams.get('year'));
  if(!['roma','guidonia-montecelio'].includes(city))return badRequest('Città non supportata',cors);
  if(!Number.isInteger(year)||year<2013||year>new Date().getUTCFullYear())return badRequest('Anno non valido',cors);
  const result=await env.TREE_DB.prepare(`
    SELECT source_key,parent_source_key,year,event_date,event_end_date,source_kind,calendar_url,location_name,locations_json,location_points_json,district,event_type,quantity,latitude,longitude,geocode_precision,
      status,validation,title,source_url,source_published_at,raw_excerpt,first_seen_at,last_checked_at
    FROM tree_events
    WHERE city=? AND (year=? OR (event_date<=? AND event_end_date>=?)) AND validation!='manual_rejected'
    ORDER BY COALESCE(event_date,source_published_at) DESC, id DESC
  `).bind(city,year,`${year}-12-31`,`${year}-01-01`).all();
  const overrideResult=await env.TREE_DB.prepare(`
    SELECT o.source_key,o.location_index,o.location_name,o.longitude,o.latitude,o.geometry_json
    FROM tree_location_overrides o JOIN tree_events e ON e.source_key=o.source_key
    WHERE e.city=? AND (e.year=? OR (e.event_date<=? AND e.event_end_date>=?))
  `).bind(city,year,`${year}-12-31`,`${year}-01-01`).all();
  const overridesBySource=new Map();
  for(const override of (overrideResult.results||[])){
    const entries=overridesBySource.get(override.source_key)||[];
    entries.push(override);overridesBySource.set(override.source_key,entries)
  }
  const events=(result.results||[]).map(row=>{
    const executionDate=treeEventExecutionDate(row);
    const locations=JSON.parse(row.locations_json||'null')||[row.location_name];
    const points=JSON.parse(row.location_points_json||'null')||[];
    const overrideFeatures=[];
    for(const override of (overridesBySource.get(row.source_key)||[])){
      const index=Number(override.location_index);
      locations[index]=override.location_name||locations[index];
      points[index]={coordinates:[Number(override.longitude),Number(override.latitude)],precision:'manual_confirmed',label:override.location_name};
      try{
        const geometry=JSON.parse(override.geometry_json||'null');
        if(geometry?.type)overrideFeatures.push({type:'Feature',properties:{locationIndex:index,precision:'manual-confirmed'},geometry})
      }catch{}
    }
    const markerEntries=points.map((point,index)=>({index,coordinates:point?.coordinates})).filter(item=>Array.isArray(item.coordinates));
    const markerCoordinates=markerEntries.map(item=>item.coordinates);
    const geometryFeatures=points.flatMap((point,index)=>point?.geometry?.type?[{type:'Feature',properties:{locationIndex:index,precision:point.precision||'automatic'},geometry:point.geometry}]:[]);
    geometryFeatures.push(...overrideFeatures);
    return{
    id:`dynamic-${row.source_key}`,sourceKey:row.source_key,parentSourceKey:row.parent_source_key||null,year:String(row.year),date:executionDate||row.event_end_date||row.source_published_at||String(row.year),
    eventDate:executionDate,eventEndDate:row.event_end_date||null,sourceKind:row.source_kind||'notice',calendarUrl:row.calendar_url||null,sourcePublishedAt:row.source_published_at||null,
    dateType:row.source_kind==='calendar'?'interval':executionDate?'execution':row.source_published_at?'publication':'year',description:row.raw_excerpt||'',
    locationName:locations.join(' · ')||row.location_name,locations,district:row.district||undefined,
    eventType:row.event_type,status:row.status,quantity:row.quantity,
    coordinates:markerCoordinates[0]||(Number.isFinite(row.longitude)&&Number.isFinite(row.latitude)?[row.longitude,row.latitude]:undefined),
    markerCoordinates:markerCoordinates.length?markerCoordinates:undefined,
    markerLocationIndexes:markerEntries.map(item=>item.index),
    locationPoints:points,
    path:geometryFeatures.length?{type:'FeatureCollection',features:geometryFeatures}:undefined,
    locationPrecision:row.geocode_precision||(row.location_name==='Roma'?'city':'address'),
    validation:row.validation,title:row.title,sourceUrl:row.source_url,
    firstSeenAt:row.first_seen_at,lastCheckedAt:row.last_checked_at
  }});
  const lastRun=await env.TREE_DB.prepare("SELECT completed_at,status,discovered,inserted,updated,errors FROM tree_sync_runs ORDER BY id DESC LIMIT 1").first();
  const years=await env.TREE_DB.prepare("SELECT DISTINCT year FROM tree_events WHERE city=? AND validation!='manual_rejected' AND year BETWEEN 2013 AND ? ORDER BY year DESC").bind(city,new Date().getUTCFullYear()).all();
  const revisions=await env.TREE_DB.prepare("SELECT source_key AS sourceKey,city,year,validation FROM tree_events WHERE validation IN ('manual_confirmed','manual_rejected')").all();
  const publisher=city==='guidonia-montecelio'?'Città di Guidonia Montecelio':'Roma Capitale';
  const calendarSync=city==='roma'?await env.TREE_DB.prepare('SELECT completed_at,events,errors FROM tree_calendar_sync_runs ORDER BY id DESC LIMIT 1').first():null;
  return json({calendarSync,source:`${publisher} · archivio dinamico`,city,year,events,availableYears:(years.results||[]).map(row=>String(row.year)),manualRevisions:revisions.results||[],lastSync:lastRun||null},200,{...cors,'Cache-Control':'no-store'})
}

function adminAuthorized(request,env){
  const expected=String(env.TREE_ADMIN_TOKEN||'');
  const supplied=String(request.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
  return Boolean(expected)&&supplied===expected
}

async function adminPasswordAuthorized(request,env){
  const expected=String(env.TREE_ADMIN_PASSWORD||'');
  const supplied=String(request.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
  if(!expected||!supplied)return false;
  const encode=value=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  const [expectedHash,suppliedHash]=await Promise.all([encode(expected),encode(supplied)]);
  const left=new Uint8Array(expectedHash),right=new Uint8Array(suppliedHash);
  let difference=left.length^right.length;
  for(let index=0;index<left.length;index+=1)difference|=left[index]^(right[index]||0);
  return difference===0
}

async function requestFingerprint(request,env){
  const ip=String(request.headers.get('CF-Connecting-IP')||'unknown');
  const salt=String(env.REPORT_HASH_SALT||env.TREE_ADMIN_PASSWORD||'aria-reports');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`${salt}:${ip}`));
  return[...new Uint8Array(digest)].map(value=>value.toString(16).padStart(2,'0')).join('')
}

async function createTreeLocationReport(request,env,cors){
  if(!env.TREE_DB)return json({error:'Archivio arboreo dinamico non configurato'},503,{...cors,'Cache-Control':'no-store'});
  const body=await request.json().catch(()=>null);
  const sourceKey=String(body?.sourceKey||'').trim().slice(0,160);
  const eventId=String(body?.eventId||'').trim().slice(0,200)||null;
  const locationIndex=Number(body?.locationIndex);
  const locationName=String(body?.locationName||'').trim().slice(0,300);
  const reason=String(body?.reason||'').trim().slice(0,1200);
  const reporterName=String(body?.reporterName||'').trim().slice(0,120)||null;
  const reporterEmail=String(body?.reporterEmail||'').trim().toLowerCase().slice(0,254)||null;
  const coordinates=body?.suggestedCoordinates;
  const longitude=Number(coordinates?.[0]),latitude=Number(coordinates?.[1]);
  if(!sourceKey||!locationName||reason.length<5)return badRequest('Evento, località e descrizione del problema sono obbligatori',cors);
  if(!Number.isInteger(locationIndex)||locationIndex<0||locationIndex>100)return badRequest('Indice località non valido',cors);
  if(reporterEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail))return badRequest('Indirizzo email non valido',cors);
  const event=await env.TREE_DB.prepare('SELECT source_key,city FROM tree_events WHERE source_key=?').bind(sourceKey).first();
  if(!event)return json({error:'Evento dinamico non trovato'},404,{...cors,'Cache-Control':'no-store'});
  const area=treeGeocodeArea(event.city);
  if(!coordinatesInsideTreeArea(longitude,latitude,event.city))return badRequest(`Posizione proposta fuori dall’area di ${area?.label||'competenza'}`,cors);
  const ipHash=await requestFingerprint(request,env);
  const recent=await env.TREE_DB.prepare("SELECT COUNT(*) AS total FROM tree_location_reports WHERE reporter_ip_hash=? AND created_at>=datetime('now','-1 day')").bind(ipHash).first();
  if(Number(recent?.total||0)>=5)return json({error:'Limite giornaliero di segnalazioni raggiunto'},429,{...cors,'Cache-Control':'no-store'});
  const now=new Date().toISOString();
  const result=await env.TREE_DB.prepare(`
    INSERT INTO tree_location_reports(source_key,event_id,location_index,location_name,reason,reporter_name,reporter_email,suggested_longitude,suggested_latitude,reporter_ip_hash,created_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?) RETURNING id
  `).bind(sourceKey,eventId,locationIndex,locationName,reason,reporterName,reporterEmail,longitude,latitude,ipHash,now).first();
  return json({ok:true,reportId:result?.id,status:'pending',reportedAt:now,emailConfirmation:Boolean(reporterEmail)},201,{...cors,'Cache-Control':'no-store'})
}

async function createTreeEventReport(request,env,cors){
  if(!env.TREE_DB)return json({error:'Archivio arboreo dinamico non configurato'},503,{...cors,'Cache-Control':'no-store'});
  const body=await request.json().catch(()=>null);
  const sourceKey=String(body?.sourceKey||'').trim().slice(0,160);
  const eventId=String(body?.eventId||'').trim().slice(0,200)||null;
  const reason=String(body?.reason||'').trim().slice(0,1200);
  const reporterName=String(body?.reporterName||'').trim().slice(0,120)||null;
  const reporterEmail=String(body?.reporterEmail||'').trim().toLowerCase().slice(0,254)||null;
  if(!sourceKey||reason.length<5)return badRequest('Evento e descrizione del problema sono obbligatori',cors);
  if(reporterEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail))return badRequest('Indirizzo email non valido',cors);
  const event=await env.TREE_DB.prepare('SELECT source_key,location_name FROM tree_events WHERE source_key=?').bind(sourceKey).first();
  if(!event)return json({error:'Evento dinamico non trovato'},404,{...cors,'Cache-Control':'no-store'});
  const ipHash=await requestFingerprint(request,env);
  const recent=await env.TREE_DB.prepare("SELECT COUNT(*) AS total FROM tree_location_reports WHERE reporter_ip_hash=? AND created_at>=datetime('now','-1 day')").bind(ipHash).first();
  if(Number(recent?.total||0)>=5)return json({error:'Limite giornaliero di segnalazioni raggiunto'},429,{...cors,'Cache-Control':'no-store'});
  const now=new Date().toISOString();
  const result=await env.TREE_DB.prepare(`
    INSERT INTO tree_location_reports(source_key,event_id,location_index,location_name,reason,reporter_name,reporter_email,reporter_ip_hash,created_at)
    VALUES(?,?,-1,?,?,?,?,?,?) RETURNING id
  `).bind(sourceKey,eventId,event.location_name,reason,reporterName,reporterEmail,ipHash,now).first();
  return json({ok:true,reportId:result?.id,status:'pending',reportedAt:now,emailConfirmation:Boolean(reporterEmail)},201,{...cors,'Cache-Control':'no-store'})
}

async function treeGeocodeSearchResponse(cors,url){
  const query=String(url.searchParams.get('q')||'').trim().slice(0,180);
  const city=String(url.searchParams.get('city')||'roma').toLowerCase();
  const area=treeGeocodeArea(city);
  if(query.length<3)return badRequest('Inserire almeno tre caratteri',cors);
  if(!area)return badRequest('Città non supportata',cors);
  const target=new URL('https://nominatim.openstreetmap.org/search');
  target.searchParams.set('format','jsonv2');target.searchParams.set('limit','5');target.searchParams.set('countrycodes','it');
  target.searchParams.set('viewbox',`${area.bbox.west},${area.bbox.north},${area.bbox.east},${area.bbox.south}`);
  target.searchParams.set('bounded','1');target.searchParams.set('q',`${query}, ${area.label}`);
  const response=await fetch(target,{headers:{Accept:'application/json','User-Agent':'A.R.I.A. location-report-search/0.9 (https://fabzip.github.io/qualita-aria/)','Referer':'https://fabzip.github.io/qualita-aria/'}});
  if(!response.ok)return json({error:`Ricerca indirizzo HTTP ${response.status}`},502,{...cors,'Cache-Control':'no-store'});
  const values=await response.json();
  const results=(values||[]).map(item=>({label:String(item.display_name||'').slice(0,300),coordinates:[Number(item.lon),Number(item.lat)]})).filter(item=>item.coordinates.every(Number.isFinite));
  return json({results},200,{...cors,'Cache-Control':'no-store'})
}

async function listTreeLocationReports(env,cors,url){
  const status=String(url.searchParams.get('status')||'pending');
  if(!['pending','approved','rejected','all'].includes(status))return badRequest('Stato non valido',cors);
  const reportWhere=status==='all'?'':'WHERE r.status=?';
  const statement=env.TREE_DB.prepare(`SELECT r.id,r.source_key,r.event_id,r.location_index,r.location_name,r.reason,r.reporter_name,r.reporter_email,r.suggested_longitude,r.suggested_latitude,r.status,r.created_at,
    e.title AS event_title,e.event_date,e.event_end_date,e.source_kind,e.calendar_url,e.locations_json,e.event_type,e.quantity AS event_quantity,e.status AS event_status,
    e.parent_source_key,e.updated_at,e.year AS event_year,e.city AS event_city,e.district AS event_district,e.source_url,e.source_published_at,e.raw_excerpt
    FROM tree_location_reports r LEFT JOIN tree_events e ON e.source_key=r.source_key ${reportWhere} ORDER BY r.created_at DESC LIMIT 200`);
  const result=await(status==='all'?statement:statement.bind(status)).all();
  return json({reports:result.results||[],adminSchemaVersion:2},200,{...cors,'Cache-Control':'no-store'})
}

async function reviewTreeLocationReport(request,env,cors){
  const body=await request.json().catch(()=>null);
  const reportId=Number(body?.reportId);
  const action=String(body?.action||'');
  if(!Number.isInteger(reportId)||!['approve','reject','update_event','delete_event'].includes(action))return badRequest('Revisione non valida',cors);
  const report=await env.TREE_DB.prepare("SELECT r.*,e.city AS event_city,e.year AS event_year,e.district AS event_district,e.source_url,e.source_published_at,e.raw_excerpt,e.event_end_date,e.parent_source_key,e.locations_json AS event_locations_json,e.location_name AS event_location_name FROM tree_location_reports r LEFT JOIN tree_events e ON e.source_key=r.source_key WHERE r.id=? AND r.status='pending'").bind(reportId).first();
  if(!report)return json({error:'Segnalazione non trovata o già revisionata'},404,{...cors,'Cache-Control':'no-store'});
  if(action==='reject'){
    await env.TREE_DB.prepare("UPDATE tree_location_reports SET status='rejected' WHERE id=?").bind(reportId).run();
    return json({ok:true,reportId,status:'rejected',notificationEmail:report.reporter_email||null},200,{...cors,'Cache-Control':'no-store'})
  }
  const excluded=await env.TREE_DB.prepare("SELECT source_key FROM tree_events WHERE source_key=? AND validation='manual_rejected'").bind(report.source_key).first();
  if(excluded)return json({error:'Evento già rimosso o suddiviso'},409,{...cors,'Cache-Control':'no-store'});
  if(action==='update_event'||action==='delete_event'){
    if(action==='delete_event'){
      await env.TREE_DB.batch([
        env.TREE_DB.prepare("UPDATE tree_events SET validation='manual_rejected',updated_at=? WHERE source_key=?").bind(new Date().toISOString(),report.source_key),
        env.TREE_DB.prepare("UPDATE tree_location_reports SET status='rejected' WHERE source_key=? AND status='pending'").bind(report.source_key),
        env.TREE_DB.prepare("UPDATE tree_location_reports SET status='approved' WHERE id=?").bind(reportId)
      ]);
      return json({ok:true,reportId,status:'approved',eventAction:'deleted',notificationEmail:report.reporter_email||null},200,{...cors,'Cache-Control':'no-store'})
    }
    if(action!=='update_event')return badRequest('Azione non valida per una segnalazione evento',cors);
    const title=String(body?.title||'').trim().slice(0,300);
    const eventDate=String(body?.eventDate||'').trim().slice(0,80)||null;
    const eventEndDate=String(body?.eventEndDate??report.event_end_date??'').trim()||null;
    const rawLocations=Array.isArray(body?.locations)?body.locations:[];
    if(rawLocations.length>100||rawLocations.some(value=>String(value||'').trim().length>300))return badRequest('Massimo 100 località, ciascuna di massimo 300 caratteri',cors);
    const locations=[...new Set(rawLocations.map(value=>String(value||'').trim()).filter(Boolean))];
    const eventType=String(body?.eventType||'').trim();
    const eventStatus=String(body?.eventStatus||'').trim();
    const quantity=body?.quantity===''||body?.quantity===null?null:Number(body?.quantity);
    const city=String(body?.city??report.event_city);
    const year=body?.year===undefined?Number(eventDate?.match(/\b(20\d{2})\b/)?.[1]||report.event_year):Number(body.year);
    const district=String(body?.district??report.event_district??'').trim().slice(0,180)||null;
    const shared=report.parent_source_key?await env.TREE_DB.prepare('SELECT source_url,source_published_at FROM tree_events WHERE source_key=?').bind(report.parent_source_key).first():null;
    const sourceUrl=String(shared?.source_url??body?.sourceUrl??report.source_url??'').trim();
    const sourcePublishedAt=String(shared?.source_published_at??body?.sourcePublishedAt??report.source_published_at??'').trim()||null;
    const description=String(body?.description??report.raw_excerpt??'').trim().slice(0,5000);
    const validDate=value=>/^20\d{2}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)===value;
    if(!['roma','guidonia-montecelio'].includes(city))return badRequest('Comune non supportato',cors);
    if(!Number.isInteger(year)||year<2013||year>new Date().getUTCFullYear())return badRequest('Anno non valido',cors);
    if(eventEndDate&&(!validDate(eventEndDate)||(eventDate&&/^20\d{2}-\d{2}-\d{2}$/.test(eventDate)&&eventEndDate<eventDate)))return badRequest('Fine lavori non valida o precedente all’inizio',cors);
  if(sourcePublishedAt&&!validDate(sourcePublishedAt))return badRequest('Data di pubblicazione non valida',cors);
    if(eventDate&&/^\d{4}-\d{2}-\d{2}$/.test(eventDate)&&(!validDate(eventDate)||Number(eventDate.slice(0,4))!==year))return badRequest('Data lavori e anno non coerenti',cors);
    try{if(!['https:','http:'].includes(new URL(sourceUrl).protocol))throw new Error()}catch{return badRequest('URL della fonte non valido',cors)}
    if(!title||!locations.length)return badRequest('Titolo e almeno una località sono obbligatori',cors);
    if(!['planting','decrement','pruning_or_decrement','unknown'].includes(eventType))return badRequest('Tipo evento non valido',cors);
    if(!['completed','emergency_completed','planned','reported','unknown'].includes(eventStatus))return badRequest('Stato evento non valido',cors);
    if(quantity!==null&&(!Number.isInteger(quantity)||quantity<0))return badRequest('Quantità non valida',cors);
    const previousLocations=JSON.parse(report.event_locations_json||'null')||[report.event_location_name];
    const locationsChanged=city!==report.event_city||JSON.stringify(previousLocations)!==JSON.stringify(locations);
    const resetPosition=locationsChanged?',latitude=NULL,longitude=NULL,geocode_precision=NULL,geocode_label=NULL,geocoded_at=NULL,location_points_json=NULL':'';
    const now=new Date().toISOString();
    await env.TREE_DB.batch([
      env.TREE_DB.prepare(`UPDATE tree_events SET title=?,city=?,year=?,event_date=?,event_end_date=?,district=?,source_url=?,source_published_at=?,raw_excerpt=?,location_name=?,locations_json=?,event_type=?,quantity=?,status=?,validation='manual_confirmed'${resetPosition},updated_at=? WHERE source_key=?`).bind(title,city,year,eventDate,eventEndDate,district,sourceUrl,sourcePublishedAt,description,locations[0],JSON.stringify(locations),eventType,quantity,eventStatus,now,report.source_key),
      ...(locationsChanged?[env.TREE_DB.prepare("DELETE FROM tree_location_overrides WHERE source_key=?").bind(report.source_key)]:[]),
      env.TREE_DB.prepare("UPDATE tree_location_reports SET status='approved' WHERE id=?").bind(reportId)
    ]);
    const geocoding=await geocodePendingTreeEvents(env.TREE_DB,report.source_key);
    return json({ok:true,reportId,status:'approved',eventAction:'updated',geocoding,notificationEmail:report.reporter_email||null},200,{...cors,'Cache-Control':'no-store'})
  }
  if(Number(report.location_index)<0)return badRequest('Azione non valida per una segnalazione evento',cors);
  if(action!=='approve')return badRequest('Azione non valida per una segnalazione di posizione',cors);
  const longitude=Number(body?.longitude??report.suggested_longitude),latitude=Number(body?.latitude??report.suggested_latitude);
  const locationName=String(body?.locationName||report.location_name).trim().slice(0,300);
  if(!coordinatesInsideTreeArea(longitude,latitude,report.event_city))return badRequest('Coordinate di approvazione non valide',cors);
  let geometryJson=null;
  if(body?.geometry){
    const geometry=body.geometry;
    if(!['LineString','MultiLineString','Polygon','MultiPolygon'].includes(geometry?.type))return badRequest('Geometria GeoJSON non valida',cors);
    geometryJson=JSON.stringify(geometry);
    if(geometryJson.length>100000)return badRequest('Geometria troppo grande',cors)
  }
  await env.TREE_DB.batch([
    env.TREE_DB.prepare(`INSERT INTO tree_location_overrides(source_key,location_index,location_name,longitude,latitude,geometry_json,report_id) VALUES(?,?,?,?,?,?,?) ON CONFLICT(source_key,location_index) DO UPDATE SET location_name=excluded.location_name,longitude=excluded.longitude,latitude=excluded.latitude,geometry_json=excluded.geometry_json,report_id=excluded.report_id`).bind(report.source_key,report.location_index,locationName,longitude,latitude,geometryJson,reportId),
    env.TREE_DB.prepare("UPDATE tree_location_reports SET status='approved' WHERE id=?").bind(reportId)
  ]);
  return json({ok:true,reportId,status:'approved',notificationEmail:report.reporter_email||null},200,{...cors,'Cache-Control':'no-store'})
}

function validateAdminTreeEvent(body,original={},allowEmptyLocations=false){
  const title=String(body?.title||'').trim();
  const city=String(body?.city??original.city??'');
  const year=Number(body?.year??original.year);
  const eventDate=String(body?.eventDate??'').trim()||null;
  const eventEndDate=String(body?.eventEndDate??original.event_end_date??'').trim()||null;
  const locations=Array.isArray(body?.locations)?[...new Set(body.locations.map(value=>String(value||'').trim()).filter(Boolean))]:[];
  const eventType=String(body?.eventType||'');
  const status=String(body?.eventStatus||'');
  const quantity=body?.quantity===''||body?.quantity===null?null:Number(body?.quantity);
  const sourceUrl=String(body?.sourceUrl??original.source_url??'').trim();
  const sourcePublishedAt=String(body?.sourcePublishedAt??original.source_published_at??'').trim()||null;
  const validDate=value=>/^20\d{2}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)===value;
  if(!title||title.length>300)throw new Error('Titolo obbligatorio, massimo 300 caratteri');
  if(!['roma','guidonia-montecelio'].includes(city))throw new Error('Comune non supportato');
  if(!Number.isInteger(year)||year<2013||year>new Date().getUTCFullYear())throw new Error('Anno non valido');
  if((!allowEmptyLocations&&!locations.length)||locations.length>100||locations.some(value=>value.length>300))throw new Error('Inserire da 1 a 100 località, massimo 300 caratteri ciascuna');
  if(!['planting','decrement','pruning_or_decrement','unknown'].includes(eventType))throw new Error('Tipo evento non valido');
  if(!['completed','emergency_completed','planned','reported','unknown'].includes(status))throw new Error('Stato evento non valido');
  if(quantity!==null&&(!Number.isSafeInteger(quantity)||quantity<0))throw new Error('Quantità non valida');
  if(eventDate&&(eventDate.length>80||(/^\d{4}-\d{2}-\d{2}$/.test(eventDate)&&(!validDate(eventDate)||Number(eventDate.slice(0,4))!==year))))throw new Error('Data lavori e anno non coerenti');
  if(eventEndDate&&(!validDate(eventEndDate)||(eventDate&&/^20\d{2}-\d{2}-\d{2}$/.test(eventDate)&&eventEndDate<eventDate)))throw new Error('Fine lavori non valida o precedente all’inizio');
  if(sourcePublishedAt&&!validDate(sourcePublishedAt))throw new Error('Data di pubblicazione non valida');
  try{if(!['https:','http:'].includes(new URL(sourceUrl).protocol))throw new Error()}catch{throw new Error('URL della fonte non valido')}
  return{title,city,year,eventDate,eventEndDate,sourceKind:original.source_kind||'notice',calendarUrl:original.calendar_url||null,locations,eventType,status,quantity,sourceUrl,sourcePublishedAt,
    district:String(body?.district??original.district??'').trim().slice(0,180)||null,
    description:String(body?.description??original.raw_excerpt??'').trim().slice(0,5000)}
}

function adminTreeInsert(db,key,event,now,parent=null){
  return db.prepare(`INSERT INTO tree_events(source_key,city,year,event_date,location_name,locations_json,district,event_type,quantity,status,validation,title,source_url,source_published_at,first_seen_at,last_checked_at,raw_excerpt,updated_at,parent_source_key,event_end_date,source_kind,calendar_url)
    VALUES(?,?,?,?,?,?,?,?,?,?,'manual_confirmed',?,?,?,?,?,?,?,?,?,?,?)`).bind(key,event.city,event.year,event.eventDate,event.locations[0]||'',JSON.stringify(event.locations),event.district,event.eventType,event.quantity,event.status,event.title,event.sourceUrl,event.sourcePublishedAt,now,now,event.description,now,parent,event.eventEndDate||null,event.sourceKind||'notice',event.calendarUrl||null)
}

async function listAdminTreeEvents(env,cors,url){
  if(!env.TREE_DB)return json({error:'Archivio arboreo non configurato'},503,{...cors,'Cache-Control':'no-store'});
  const city=url.searchParams.get('city'),year=Number(url.searchParams.get('year'));
  if(!['roma','guidonia-montecelio'].includes(city)||!Number.isInteger(year)||year<2013||year>new Date().getUTCFullYear())return badRequest('Comune o anno non valido',cors);
  const rows=await env.TREE_DB.prepare(`SELECT id,source_key,title AS event_title,city AS event_city,year AS event_year,event_date,event_end_date,source_kind,calendar_url,district AS event_district,locations_json,location_name,event_type,quantity AS event_quantity,status AS event_status,source_url,source_published_at,raw_excerpt,updated_at,parent_source_key,validation
    FROM tree_events WHERE city=? AND year=? AND validation!='manual_rejected' ORDER BY COALESCE(event_date,source_published_at) DESC,id DESC`).bind(city,year).all();
  return json({events:(rows.results||[]).map(row=>({...row,event_date:treeEventExecutionDate(row)})),adminSchemaVersion:3},200,{...cors,'Cache-Control':'no-store'})
}

async function editAdminTreeEvent(request,env,cors){
  if(!env.TREE_DB)return json({error:'Archivio arboreo non configurato'},503,{...cors,'Cache-Control':'no-store'});
  const body=await request.json().catch(()=>null);
  const key=String(body?.sourceKey||'').trim();
  const action=String(body?.action||'');
  if(!key||key.length>160||!['update_event','split_event','delete_event'].includes(action))return badRequest('Evento o azione non validi',cors);
  const db=env.TREE_DB;
  const original=await db.prepare('SELECT * FROM tree_events WHERE source_key=?').bind(key).first();
  if(original?.validation==='manual_rejected')return json({error:'Evento già escluso o suddiviso: ricaricare l’elenco'},409,{...cors,'Cache-Control':'no-store'});
  if(original&&body.expectedUpdatedAt!==original.updated_at)return json({error:'Evento modificato nel frattempo: ricaricare l’elenco prima di salvare'},409,{...cors,'Cache-Control':'no-store'});
  let event,parts=[];
  try{
    // Existing source records may have no parsed address. Validate the replacement,
    // not the incomplete original that the administrator is correcting.
    event=original?{
      title:original.title,city:original.city,year:original.year,eventDate:original.event_date,eventEndDate:original.event_end_date,sourceKind:original.source_kind,calendarUrl:original.calendar_url,locations:JSON.parse(original.locations_json||'null')||[original.location_name],eventType:original.event_type,status:original.status,quantity:original.quantity,sourceUrl:original.source_url,sourcePublishedAt:original.source_published_at,description:original.raw_excerpt,district:original.district
    }:validateAdminTreeEvent(body.original,{},true);
    if(action==='update_event'){
      const shared=original?.parent_source_key?await db.prepare('SELECT source_url,source_published_at FROM tree_events WHERE source_key=?').bind(original.parent_source_key).first():null;
      event=validateAdminTreeEvent(shared?{...body,sourceUrl:shared.source_url,sourcePublishedAt:shared.source_published_at}:body,original||{});
    }
    if(action==='split_event'){
      if(!Array.isArray(body.parts)||body.parts.length<2||body.parts.length>20)throw new Error('Inserire da 2 a 20 interventi');
      parts=body.parts.map((part,index)=>{
        try{return validateAdminTreeEvent({...part,sourceUrl:event.sourceUrl,sourcePublishedAt:event.sourcePublishedAt},original||{})}
        catch(error){throw new Error(`Intervento ${index+1}: ${error.message}`)}
      });
      if(parts.reduce((n,part)=>n+part.locations.length,0)>100)throw new Error('Massimo 100 località complessive');
    }
  }catch(error){return badRequest(error.message,cors)}
  const now=new Date().toISOString();
  const audit=db.prepare(`INSERT INTO tree_admin_audit(source_key,action,previous_json,result_json,created_at) VALUES(?,?,${original?"CASE WHEN EXISTS(SELECT 1 FROM tree_events WHERE source_key=? AND updated_at=? AND validation!='manual_rejected') THEN ? ELSE NULL END":"?"},?,?)`);
  const commands=[];
  if(!original)commands.push(adminTreeInsert(db,key,event,now));
  if(action==='update_event'){
    const oldLocations=original?JSON.parse(original.locations_json||'null')||[original.location_name]:event.locations;
    const changed=!original||original.city!==event.city||JSON.stringify(oldLocations)!==JSON.stringify(event.locations);
    commands.push(db.prepare(`UPDATE tree_events SET title=?,city=?,year=?,event_date=?,event_end_date=?,district=?,locations_json=?,location_name=?,event_type=?,quantity=?,status=?,source_url=?,source_published_at=?,raw_excerpt=?,validation='manual_confirmed',updated_at=?${changed?',latitude=NULL,longitude=NULL,geocode_precision=NULL,geocode_label=NULL,geocoded_at=NULL,location_points_json=NULL':''} WHERE source_key=?`)
      .bind(event.title,event.city,event.year,event.eventDate,event.eventEndDate,event.district,JSON.stringify(event.locations),event.locations[0],event.eventType,event.quantity,event.status,event.sourceUrl,event.sourcePublishedAt,event.description,now,key));
    if(changed)commands.push(db.prepare('DELETE FROM tree_location_overrides WHERE source_key=?').bind(key));
  }else{
    commands.push(db.prepare("UPDATE tree_events SET validation='manual_rejected',split_parent=?,updated_at=? WHERE source_key=?").bind(action==='split_event'?1:0,now,key));
    commands.push(db.prepare("UPDATE tree_location_reports SET status='rejected' WHERE source_key=? AND status='pending'").bind(key));
  }
  const children=parts.map(part=>({key:`admin-${crypto.randomUUID()}`,event:part}));
  for(const child of children)commands.push(adminTreeInsert(db,child.key,child.event,now,key));
  commands.unshift(audit.bind(key,action,...(original?[key,body.expectedUpdatedAt]:[]),JSON.stringify(original||body.original),JSON.stringify({event,children}),now));
  // D1 batch is transactional: original suppression and children become visible together.
  try{await db.batch(commands)}catch(error){
    if(/tree_admin_audit.previous_json|UNIQUE constraint failed: tree_events.source_key/.test(String(error.message)))return json({error:'Evento modificato nel frattempo: ricaricare l’elenco'},409,{...cors,'Cache-Control':'no-store'});
    throw error;
  }
  const geocoding={attempted:0,geocoded:0,rejected:0};
  // One bounded geocoding pass; cron completes any remaining locations.
  const targets=action==='split_event'?children.map(child=>child.key):action==='update_event'?[key]:[];
  for(const target of targets){
    if(geocoding.attempted>=TREE_MAX_GEOCODES_PER_RUN)break;
    try{
      const result=await geocodePendingTreeEvents(db,target,TREE_MAX_GEOCODES_PER_RUN-geocoding.attempted);
      for(const field of ['attempted','geocoded','rejected'])geocoding[field]+=result[field]||0;
    }catch{geocoding.pending=true;break}
  }
  return json({ok:true,sourceKey:key,action,children:children.map(child=>child.key),geocoding},200,{...cors,'Cache-Control':'no-store'})
}

async function reviewTreeEvent(request,env,cors){
  if(!env.TREE_DB)return json({error:'Archivio arboreo dinamico non configurato'},503,{...cors,'Cache-Control':'no-store'});
  const body=await request.json().catch(()=>null);
  const sourceKey=String(body?.sourceKey||'').trim();
  const validation=String(body?.validation||'').trim();
  const status=String(body?.status||'').trim();
  const eventType=String(body?.eventType||'').trim();
  const quantity=body?.quantity===null?null:Number(body?.quantity);
  if(!sourceKey)return badRequest('sourceKey obbligatorio',cors);
  if(!['manual_confirmed','manual_rejected'].includes(validation))return badRequest('validation non valida',cors);
  if(!['completed','emergency_completed','planned','reported','unknown'].includes(status))return badRequest('status non valido',cors);
  if(!['planting','decrement','pruning_or_decrement','unknown'].includes(eventType))return badRequest('eventType non valido',cors);
  if(quantity!==null&&(!Number.isInteger(quantity)||quantity<0))return badRequest('quantity non valida',cors);
  const excluded=await env.TREE_DB.prepare("SELECT source_key FROM tree_events WHERE source_key=? AND validation='manual_rejected'").bind(sourceKey).first();
  if(excluded)return json({error:'Evento già rimosso o suddiviso'},409,{...cors,'Cache-Control':'no-store'});
  const result=await env.TREE_DB.prepare(`
    UPDATE tree_events SET validation=?,status=?,event_type=?,quantity=?,
      location_name=COALESCE(?,location_name),updated_at=? WHERE source_key=?
  `).bind(validation,status,eventType,quantity,body?.locationName||null,new Date().toISOString(),sourceKey).run();
  if(!result.meta?.changes)return json({error:'Evento non trovato'},404,{...cors,'Cache-Control':'no-store'});
  return json({ok:true,sourceKey,validation,status,eventType,quantity},200,{...cors,'Cache-Control':'no-store'})
}

const SNOW_ALERT_FEED='https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-italy';
function parseSnowAlerts(xml,now=Date.now()){
  if(!/<feed\b/.test(xml)||!/<\/feed>\s*$/.test(xml)||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Feed MeteoAlarm non valido');
  const text=(block,tag)=>decodeHtml(block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`))?.[1]||'');
  const updated=text(xml.split('<entry>')[0],'updated'),published=Date.parse(updated);
  if(!Number.isFinite(published)||published>now+300000)throw Error('Data MeteoAlarm non valida');
  const warnings=new Map();
  for(const match of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)){
    const block=match[1],event=text(block,'cap:event');
    if(!/snow|neve|ghiaccio/i.test(event)||text(block,'cap:status')!=='Actual'||text(block,'cap:scope')!=='Public'||!['Alert','Update'].includes(text(block,'cap:message_type')))continue;
    const onset=text(block,'cap:onset')||text(block,'cap:effective'),expires=text(block,'cap:expires'),area=text(block,'cap:areaDesc');
    if(!area||!Number.isFinite(Date.parse(onset))||!Number.isFinite(Date.parse(expires))||Date.parse(expires)<=now||Date.parse(expires)<=Date.parse(onset))continue;
    const severity=text(block,'cap:severity'),level=({Moderate:'Gialla',Severe:'Arancione',Extreme:'Rossa'})[severity];
    if(!level)continue;
    const id=text(block,'cap:identifier'),key=`${id}:${area}:${onset}:${expires}`;
    warnings.set(key,{id,area,level,onset,expires,url:'https://meteoalarm.org?region=IT'});
  }
  return {source:'MeteoAlarm / EUMETNET · Aeronautica Militare',url:SNOW_ALERT_FEED,updated,stale:now-published>6*3600000,warnings:[...warnings.values()]}
}
async function snowAlertsResponse(cors){
  const edgeCache=typeof caches==='undefined'?null:caches.default,cacheKey=new Request('https://qualita-aria-temperature.fabzip.workers.dev/internal/snow-alerts-v1');
  const cached=edgeCache?await edgeCache.match(cacheKey).catch(()=>null):null;
  if(cached){const headers=new Headers(cached.headers);for(const [key,value] of Object.entries(cors))headers.set(key,value);return new Response(cached.body,{headers})}
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  let reader;
  try{
    const response=await fetch(SNOW_ALERT_FEED,{signal:controller.signal,redirect:'manual',headers:{Accept:'*/*','User-Agent':'ARIA/1.0 (+https://fabzip.github.io/qualita-aria/)'},cache:'no-store'});
    if(!response.ok||!response.body)throw Error(`Feed MeteoAlarm non disponibile (HTTP ${response.status})`);
    reader=response.body.getReader();const chunks=[];let size=0;
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2000000)throw Error('Feed MeteoAlarm troppo grande');chunks.push(value)}
    const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
    const result=json(parseSnowAlerts(new TextDecoder().decode(bytes)),200,{'Cache-Control':'public, max-age=300'});
    if(edgeCache)await edgeCache.put(cacheKey,result.clone()).catch(()=>{});
    const headers=new Headers(result.headers);for(const [key,value] of Object.entries(cors))headers.set(key,value);
    return new Response(result.body,{headers});
  }catch(error){console.warn(JSON.stringify({service:'snow-alerts',error:String(error?.message||error)}));return json({error:'Avvisi neve e ghiaccio non disponibili. Consulta MeteoAlarm e la Protezione Civile regionale.'},502,{...cors,'Cache-Control':'no-store'})}
  finally{clearTimeout(timer);if(reader)await reader.cancel().catch(()=>{})}
}

export default{
  async scheduled(controller,env,ctx){
    if(String(env.TREE_SYNC_ENABLED||'true')!=='true')return;
    if(!env.TREE_DB)return;
    if(controller.cron==='10 3 * * *'){
      ctx.waitUntil(syncTreeCalendars(env));
      return
    }
    if(controller.cron==='30 3 * * *'){
      ctx.waitUntil(geocodePendingTreeEvents(env.TREE_DB));
      return
    }
    if(controller.cron==='0 3 * * *')ctx.waitUntil(refreshTreeSources(env))
  },
  async fetch(request,env,ctx){
    const url=new URL(request.url);
    const origin=request.headers.get('Origin')||'';
    const cors=corsHeaders(origin);

    if(cors===null){
      return json({error:'Origin non autorizzata'},403)
    }

    if(request.method==='OPTIONS'){
      return new Response(null,{status:204,headers:cors})
    }

    if(request.method==='POST'&&url.pathname==='/v1/trees/refresh'){
      if(!adminAuthorized(request,env))return json({error:'Non autorizzato'},401,{...cors,'Cache-Control':'no-store'});
      try{return json(await(url.searchParams.get('scope')==='calendars'?syncTreeCalendars(env):refreshTreeSources(env)),200,{...cors,'Cache-Control':'no-store'})}
      catch(error){return json({error:String(error?.message||error)},502,{...cors,'Cache-Control':'no-store'})}
    }

    if(url.pathname==='/v1/trees/admin/events'&&['GET','POST'].includes(request.method)){
      if(!await adminPasswordAuthorized(request,env))return json({error:'Password amministratore non valida'},401,{...cors,'Cache-Control':'no-store'});
      try{return await(request.method==='GET'?listAdminTreeEvents(env,cors,url):editAdminTreeEvent(request,env,cors))}
      catch(error){
        if(/no such (column|table)/i.test(String(error.message)))return json({error:'Applicare la migrazione D1 0012 e aggiornare il Worker ambientale a 0.10.0.'},503,{...cors,'Cache-Control':'no-store'});
        throw error;
      }
    }

    if(request.method==='POST'&&url.pathname==='/v1/trees/review'){
      if(!adminAuthorized(request,env))return json({error:'Non autorizzato'},401,{...cors,'Cache-Control':'no-store'});
      return reviewTreeEvent(request,env,cors)
    }

    if(request.method==='POST'&&url.pathname==='/v1/trees/location-reports'){
      return createTreeLocationReport(request,env,cors)
    }

    if(request.method==='POST'&&url.pathname==='/v1/trees/event-reports'){
      return createTreeEventReport(request,env,cors)
    }

    if(request.method==='GET'&&url.pathname==='/v1/trees/location-reports'){
      if(!await adminPasswordAuthorized(request,env))return json({error:'Password amministratore non valida'},401,{...cors,'Cache-Control':'no-store'});
      return listTreeLocationReports(env,cors,url)
    }

    if(request.method==='POST'&&url.pathname==='/v1/trees/location-reports/review'){
      if(!await adminPasswordAuthorized(request,env))return json({error:'Password amministratore non valida'},401,{...cors,'Cache-Control':'no-store'});
      return reviewTreeLocationReport(request,env,cors)
    }

    if(request.method==='GET'&&url.pathname==='/v1/trees/geocode'){
      return treeGeocodeSearchResponse(cors,url)
    }

    if(request.method!=='GET'){
      return json({error:'Metodo non consentito'},405,{
        ...cors,
        Allow:'GET,OPTIONS'
      })
    }

    if(url.pathname==='/v1/weather/snow-alerts')return snowAlertsResponse(cors);

    if(url.pathname==='/health'){
      return json({
        ok:true,
        service:'qualita-aria-temperature-proxy',
        version:'0.11.2',
        era5Land:true,
        observedStations:true,
        arpaLazioPhysical:true,
        nceiGlobalSummaryOfYear:true,
        meteostatObservationOnlyFallback:true,
        modeledTemperatureAccepted:false,
        stationCoverageThresholdPct:OBSERVED_COVERAGE_MIN*100,
        historicalFrom:1950,
        treeEventsDynamic:Boolean(env.TREE_DB),
        treeCities:['roma','guidonia-montecelio'],
        treeSyncSchedule:'0 3 * * *',
        treeGeocodeSchedule:'30 3 * * *',
        cacheSeconds:CACHE_TTL
      },200,{
        ...cors,
        'Cache-Control':'no-store'
      })
    }

    if(url.pathname==='/v1/temperature'){
      const bbox=bboxNumbers(url.searchParams.get('bbox'));
      const year=yearParam(url.searchParams.get('year'));

      if(!bbox)return badRequest('Bounding box non valida',cors);
      if(year===null){
        return badRequest(
          'Anno non valido: sono ammessi anni completi dal 1950.',
          cors
        )
      }

      return eraViewportResponse(ctx,cors,{bbox,year})
    }

    if(url.pathname==='/v1/observed'){
      const bbox=bboxNumbers(url.searchParams.get('bbox'));
      const year=yearParam(url.searchParams.get('year'));
      const pollutantSource=String(
        url.searchParams.get('pollutantSource')||''
      ).trim().toLowerCase();

      if(!bbox)return badRequest('Bounding box non valida',cors);
      if(year===null)return badRequest('Anno non valido',cors);
      if(!['arpa','eea'].includes(pollutantSource)){
        return badRequest(
          'pollutantSource deve essere arpa oppure eea.',
          cors
        )
      }

      return observedResponse(ctx,cors,{
        pollutantSource,
        year,
        bbox
      })
    }

    if(url.pathname==='/v1/trees/events'){
      return treeEventsResponse(env,cors,url)
    }

    return json({
      error:'Endpoint non trovato',
      endpoints:[
        '/health',
        '/v1/trees/events?city=roma&year=2026',
        '/v1/trees/events?city=guidonia-montecelio&year=2024',
        '/v1/temperature?bbox=12.2,41.7,12.8,42.1&year=2025',
        '/v1/observed?pollutantSource=arpa&bbox=12.1,41.7,12.8,42.1&year=2025',
        '/v1/observed?pollutantSource=eea&bbox=9,45,10,46&year=2025'
      ]
    },404,cors)
  }
};
