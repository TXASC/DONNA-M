#!/usr/bin/env python3
"""Builds the neighborhood pages and refreshes the shared banner, footer and head tags on every page.
   Preview:  python3 tools/build.py
   Launch:   python3 tools/build.py --site https://YOURDOMAIN
             (adds canonical links and sitemap, removes the "hide from Google" tag)
   Before launch, fill in BROKER and IABS below. The launch build refuses to run without them."""
import re,sys,json,math,pathlib,html
ROOT=pathlib.Path(__file__).resolve().parent.parent; sys.path.insert(0,str(ROOT/'tools'))
import places as D
SITE=sys.argv[sys.argv.index('--site')+1].rstrip('/') if '--site' in sys.argv else ''
BROKER=''   # broker's licensed or registered name, exactly as TREC lists it
IABS=''     # path to the broker's completed Information About Brokerage Services PDF
if SITE and not (BROKER and IABS): sys.exit('Add BROKER and IABS before a launch build. Texas requires both.')
V='20270104'; e=html.escape
DESC={'':'Free property tax break check for Dallas-area homes. See whether the county shows a homestead exemption, then plan your next move with Mallory Adams.',
'home-check/':'Type a Dallas-area address and see what the county has on file: homestead exemption, appraised value, year built and flood zone. Free, no sign-up.',
'my-home/':'Keep your home’s maintenance, equipment and service history in one place, stored on your own device.',
'sell/':'Work out what you would keep from selling your North Texas home, line by line, with no assumed costs.',
'buy/':'A plain checklist for buying your first home in Dallas and North Texas, with official down payment help resources.',
'about/':'Mallory Adams helps people buy and sell homes across Dallas and North Texas.',
'connect/':'Ask Mallory Adams a question about buying, selling or owning a home in North Texas.',
'first-home-night/':'A relaxed evening for first-time buyers in Dallas and North Texas. Bring every question.',
'privacy/':'What this site looks up, where it goes and what stays on your device.',
'neighborhoods/':'Fly over 22 Dallas and North Texas neighborhoods, from Deep Ellum to Celina, and find the one that feels like home.'}
NAV=[('home-check/','Home Check'),('my-home/','My Home'),('sell/','Selling'),('buy/','Buying'),('neighborhoods/','Neighborhoods'),('about/','About')]
SKY="<script>(function(){var h=12;try{h=+new Intl.DateTimeFormat('en-US',{hour:'numeric',hourCycle:'h23',timeZone:'America/Chicago'}).format(new Date())}catch(e){}document.documentElement.dataset.sky=h<6||h>=20?'night':h<9?'dawn':h<17?'day':'golden'})()</script>"
def header(up,here,intent='general'):
    links=''.join(f'<a href="{up}{u}"{" class=\"home-nav\"" if u=="my-home/" else ""}{" aria-current=\"page\"" if here.startswith(u) else ""}>{t}</a>' for u,t in NAV)
    return f'<header class="nav"><div class="wrap navin"><a class="brand" href="{up or "./"}">Mallory Adams<span>North Texas real estate</span></a><button class="menu" id="menu-toggle" aria-expanded="false" aria-controls="navlinks">Menu <span aria-hidden="true">☰</span></button><nav id="navlinks" class="navlinks" aria-label="Main navigation">{links}<a class="btn small" href="{up}connect/?intent={intent}">Let’s talk</a></nav></div></header>'
def footer(up,note):
    broker=f'<span>{e(BROKER)}</span>' if BROKER else '<span>Brokerage name to be added before launch</span>'
    iabs=f'<a href="{up}{IABS}">Texas Real Estate Commission Information About Brokerage Services</a>' if IABS else '<span>TREC Information About Brokerage Services (waiting on the broker’s form)</span>'
    return f'<footer class="footer"><div class="wrap"><div class="footer-top"><a class="brand" href="{up or "./"}">Mallory Adams<span>North Texas real estate</span></a><nav class="footer-nav" aria-label="Footer">'+''.join(f'<a href="{up}{u}">{t}</a>' for u,t in NAV+[('first-home-night/','First Home Night'),('privacy/','Privacy')])+f'</nav></div><div class="notices">{broker}{iabs}<a href="https://www.trec.texas.gov/forms/consumer-protection-notice" target="_blank" rel="noopener">TREC Consumer Protection Notice</a><span>Equal Housing Opportunity</span></div><div class="footer-fine"><p>{note}</p></div></div></footer>'
def shell(up,path,title):
    d=DESC[path] if path in DESC else None
    d=d or D_DESC[path]
    x=f'<meta name="description" content="{e(d)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Mallory Adams, North Texas real estate"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(d)}">'
    if SITE: x+=f'<link rel="canonical" href="{SITE}/{path}"><meta property="og:url" content="{SITE}/{path}"><meta property="og:image" content="{SITE}/assets/highlands-overview.webp">'
    return f'<!--shell-->{x}{SKY}<link rel="stylesheet" href="{up}assets/lights.css?v={V}"><script defer src="{up}assets/lights.js?v={V}"></script><!--/shell-->'
D_DESC={}
NOTE='Design preview. No form on this site sends or saves anything yet. Drawn scenes are illustrations, not photos of real homes. Aerial imagery © Esri, Maxar, Earthstar Geographics. Landmark locations © OpenStreetMap contributors. Calculators use only the numbers you enter.'
def miles(a,b,c,d):
    r=math.radians;h=math.sin(r(c-a)/2)**2+math.cos(r(a))*math.cos(r(c))*math.sin(r(d-b)/2)**2;return 7917.5*math.asin(math.sqrt(h))
def aerial(lat,lon,w,hh,span):
    k=math.cos(math.radians(lat));return f'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox={lon-span/k:.5f},{lat-span*hh/w:.5f},{lon+span/k:.5f},{lat+span*hh/w:.5f}&amp;bboxSR=4326&amp;imageSR=3857&amp;size={w},{hh}&amp;format=jpg&amp;f=image'
def jsn(o): return json.dumps(o,ensure_ascii=False).replace('<','\\u003c')
COUNTY={D.DC:('Dallas Central Appraisal District','https://www.dallascad.org/SearchAddr.aspx'),D.CC:('Collin Central Appraisal District','https://collincad.org/'),D.NC:('Denton Central Appraisal District','https://www.dentoncad.com/'),D.RC:('Rockwall Central Appraisal District','https://comptroller.texas.gov/taxes/property-tax/county-directory/rockwall.php')}
SAVE='<svg aria-hidden="true" viewBox="0 0 20 24"><path d="M4 2h12v19l-6-4.4L4 21z" stroke-linejoin="round"/></svg>'
def head(up,path,title,extra=''):
    robots='' if SITE else '<meta name="robots" content="noindex,nofollow,noarchive">'
    return f'<!doctype html>\n<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">{robots}<meta name="referrer" content="strict-origin-when-cross-origin"><meta name="theme-color" content="#35314f"><title>{e(title)}</title><link rel="stylesheet" href="{up}assets/site.css"><link rel="stylesheet" href="{up}assets/cinema.css?v=4"><link rel="stylesheet" href="{up}assets/refinement.css?v=4"><script defer src="{up}assets/site.js?v=6"></script>{extra}{shell(up,path,title)}</head>'
def guide(slug,p):
    up='../../';path=f'neighborhoods/{slug}/';title=f'{p["name"]} homes and neighborhood guide | Mallory Adams'
    D_DESC[path]=f'{p["line"]} Fly over {p["short"]}, see county housing facts and plan a day there with Mallory Adams.'
    dd=miles(p['lat'],p['lon'],32.7811,-96.7990); da=miles(p['lat'],p['lon'],32.8998,-97.0403)
    facts=list(p['facts'])
    facts.append((f'{dd:.0f} miles' if dd>=1.5 else 'You’re here',('to downtown Dallas' if dd>=1.5 else 'Downtown Dallas')+f', and {da:.0f} to DFW Airport, in a straight line. Roads take longer.'))
    cad,url=COUNTY[p['county']]
    cfg=dict(short=p['short'],lat=p['lat'],lon=p['lon'],z=p['z'],stops=[{k:s[k] for k in('name','lat','lon','z','note')} for s in p['stops']])
    img=p.get('imgsrc') or (f'atlas/{p["img"]}.webp' if p.get('img') else '')
    fig=f'<figure><img src="{up}assets/{img}" alt="Illustration inspired by {e(p["short"])}" loading="lazy" decoding="async"><figcaption>An illustration, not a photo of a real home.</figcaption></figure>' if img else ''
    q,opts,right,why=p['q']
    season=''
    if slug=='deerfield': season='<section class="day" style="background:#11251e"><div class="wrap g-sec" style="padding-block:0"><h2 style="color:#ffe6b8">Coming for the lights?</h2><p style="color:#f3ead4;max-width:42em;font-size:18px">The 2026 season ran December 1 to 30. Check the official page for next year’s dates and traffic plan. Lines off Legacy Drive get long, so try the Quincy Road side. Stay in the car, keep driveways clear and keep the music down. People live here.</p><div class="g-links"><a style="color:#ffd992" href="https://events.visitplano.com/event/deerfield-holiday-lights-2026">Visit Plano listing</a></div></div></section>'
    others=[s for g in D.GROUPS if slug in g[3] for s in g[3] if s!=slug][:3]
    body=f'''<body><a class="skip" href="#guide">Skip to the guide</a>{header(up,'neighborhoods/','neighborhood&amp;area='+slug)}<main id="main" class="g" data-area-guide>
<section class="fly" data-fly><div class="fly-map" role="region" aria-label="Aerial map of {e(p['short'])}"></div><div class="fly-porch"></div>
<div class="wrap fly-copy"><a class="crumb" href="../">All 22 neighborhoods</a><h1>{e(p['name'])}</h1><p class="line">{e(p['line'])}</p><div class="fly-note" hidden aria-live="polite"><strong></strong><span></span></div><div class="fly-stops" role="group" aria-label="Fly to a place">{''.join(f'<button type="button" data-stop="{i}" aria-pressed="false"><small>{s["when"]}</small>{e(s["name"])}</button>' for i,s in enumerate(p['stops']))}<button type="button" data-fly-all><small>Zoom out</small>See it all</button></div></div>
<script type="application/json">{jsn(cfg)}</script></section>
<section class="g-sec" id="guide"><div class="wrap g-story"><div><h2>{'What it’s like' if slug!='highlands' else 'Home turf'}</h2><p>{e(p['story'])}</p><button type="button" hidden class="atlas-save atlas-save-guide" data-save="{slug}" data-name="{e(p['name'])}" aria-pressed="false">{SAVE}<span data-save-label>Save area</span></button><span class="sr" role="status" data-announce></span><div class="g-links">{''.join(f'<a href="{e(u)}">{e(t)}</a>' for t,u in p['links'])}</div></div><div><dl class="ledger">{''.join(f'<div><dt>{e(a)}</dt><dd>{e(b)}</dd></div>' for a,b in facts)}</dl>{f'<p class="ledger-src">{e(p["src"])}</p>' if p['src'] else ''}</div></div>{f'<div class="wrap" style="margin-top:44px"><div style="max-width:820px" class="g-story" ><div style="grid-column:1/-1">{fig}</div></div></div>' if fig else ''}</section>
<section class="day g-sec"><div class="wrap"><h2>Spend a day here first.</h2><ol>{''.join(f'<li><b>{s["when"]}</b><div><strong>{e(s["name"])}</strong><p>{e(s["note"])}</p></div><button type="button" data-stop="{i}" aria-pressed="false">See it from above</button></li>' for i,s in enumerate(p['stops']))}</ol></div></section>{season}
<section class="pq g-sec" data-porch-question="{slug}" data-right="{right}"><div class="wrap"><div class="pq-window" data-window="{slug}" aria-hidden="true"></div><div><p>Front porch question</p><h2>{e(q)}</h2><div class="pq-choices">{''.join(f'<button type="button" data-pick="{i}">{e(o)}</button>' for i,o in enumerate(opts))}</div><div class="pq-answer" tabindex="-1" role="status" hidden><p class="pq-verdict"></p><p>{e(why)}</p><p class="pq-lit"></p><a style="color:#ffd992;min-height:44px;display:inline-flex;align-items:center" href="../#windows">See your windows</a></div></div></div></section>
<section class="g-sec"><div class="wrap"><h2>Before you fall in love with a house</h2><ul class="checks">{''.join(f'<li><strong>{e(a)}</strong><span>{e(b)}</span></li>' for a,b in p['checks'])}</ul></div></section>
<section class="own g-sec"><div class="wrap"><div><h2>Already own here?</h2><p>{e(p['name'].split(' & ')[0])} homes are {'mostly ' if slug in('coppell','richardson','rail-district','flower-mound','aubrey') else ''}on the {cad}’s books. Check whether yours is getting its homestead tax break.</p><div class="g-links"><a href="{url}">{cad}</a></div></div><form class="own-form" id="home-entry" data-target="{up}home-check/" action="{up}home-check/"><label for="home-address">Your street address</label><input id="home-address" placeholder="Street, city, TX" required maxlength="100" autocomplete="street-address"><button class="btn" type="submit">Check my home</button><a hidden id="home-search-status" class="btn text"></a></form></div></section>
<section class="g-next g-sec"><div class="wrap"><h2>Want to walk it with Mallory?</h2><p>Tell her what a good Saturday looks like for you. She can show you the streets that fit it.</p><div class="row"><a class="btn" href="{up}connect/?intent=neighborhood&amp;area={slug}">Ask about {e(p['short'])}</a>{''.join(f'<a href="../{s}/">{e(D.P[s]["short"][0].upper()+D.P[s]["short"][1:])}</a>' for s in others)}</div></div></section>
</main>{footer(up,NOTE)}</body></html>'''
    extra=f'<link rel="stylesheet" href="{up}assets/atlas/atlas.css?v=1"><script defer src="{up}assets/atlas/atlas.js?v=1"></script><script defer src="{up}assets/address-search.js?v={V}"></script>'
    h=head(up,path,title,extra).replace('<!--/shell-->',f'<script defer src="{up}assets/flyover.js?v={V}"></script><!--/shell-->')
    out=ROOT/path;out.mkdir(exist_ok=True);(out/'index.html').write_text(h+body)
def hub():
    up='../';rows=''
    for g,t,sub,slugs in D.GROUPS:
        arts=''
        for s in slugs:
            p=D.P[s];img=p.get('imgsrc') or (f'atlas/{p["img"]}.webp' if p.get('img') else '')
            src=f'../assets/{img}' if img else aerial(p['stops'][0]['lat'],p['stops'][0]['lon'],380,240,.0035)
            alt=('Illustration inspired by ' if img else 'Aerial view of ')+p['short']
            arts+=f'<article class="atlas-row" data-place="{s}" data-search="{e(p["name"]+" "+p["area"]+" "+p["county"]+" "+t+" "+p["line"]+" "+" ".join(x["name"] for x in p["stops"]))} trails parks restaurants"><a class="atlas-thumb" href="{s}/" tabindex="-1" aria-hidden="true"><img src="{src}" alt="{e(alt)}" loading="lazy" decoding="async"></a><div class="atlas-rowinfo"><h3><a href="{s}/">{e(p["name"])}</a></h3><p>{e(p["line"])}</p><span class="atlas-meta">{e(p["area"]+("" if "County" in p["area"] else ", "+p["county"]))}</span></div><button type="button" hidden class="atlas-save" data-save="{s}" data-name="{e(p["name"])}" aria-pressed="false">{SAVE}</button></article>'
        rows+=f'<section class="atlas-group" data-group="{g}"><div class="atlas-group-intro"><h2>{t}</h2><p>{sub}</p></div><div class="atlas-routes">{arts}</div></section>'
    arr=[dict(slug=s,name=p['name'],lat=p['lat'],lon=p['lon']) for s,p in D.P.items()]
    wins=''.join(f'<li><a href="{s}/" data-window="{s}">{e(p["short"][0].upper()+p["short"][1:])}<span class="sr"></span></a></li>' for s,p in D.P.items())
    filt=''.join(f'<button type="button" data-filter="{g}" aria-pressed="false">{t}</button>' for g,t,_,_ in D.GROUPS)
    body=f'''<body><a class="skip" href="#areas">Skip to the list</a>{header(up,'neighborhoods/','neighborhood')}<main id="main" class="atlas atlas-numberless" data-atlas>
<section class="fly fly-hub" data-fly-all-areas><img class="fly-still" src="../assets/atlas/dallas-core.webp" alt="" loading="lazy"><div class="fly-map" role="region" aria-label="Map of 22 North Texas neighborhoods"></div><div class="fly-porch"></div><div class="wrap fly-copy"><h1>Find where you’d leave the porch light on.</h1><p class="line">Twenty-two places across North Texas. Tap a light and fly in.</p></div><script type="application/json">{jsn(arr)}</script></section>
<section class="atlas-tools" id="areas" data-atlas-controls hidden aria-label="Find areas"><div class="wrap"><div class="atlas-toolrow"><div class="atlas-searchwrap"><label for="atlas-search">Search by place or interest</label><input id="atlas-search" class="atlas-search" data-atlas-search type="search" autocomplete="off" placeholder="Try lake, theater, Collin County"></div><button type="button" class="atlas-save-filter" data-filter-saved aria-pressed="false">{SAVE}Saved areas</button></div><div class="atlas-filters" role="group" aria-label="Browse by setting"><button type="button" data-filter="all" aria-pressed="true">All 22</button>{filt}</div></div></section>
<div class="wrap atlas-main"><p class="sr" role="status" data-announce></p><div data-atlas-list>{rows}</div><div class="atlas-empty" data-atlas-empty hidden><p>No areas match.</p><button class="btn alt" type="button" data-atlas-reset>Show all areas</button></div></div>
<section class="block" id="windows"><div class="wrap"><h2>Light up the block</h2><p data-window-count></p><ul>{wins}</ul><div data-window-prize hidden><p>Know which ones you’d live in? Tell Mallory your top three.</p><a class="btn" href="../connect/?intent=neighborhood">Send Mallory my top three</a></div><button class="plain" type="button" data-window-clear hidden>Turn the lights back off</button></div></section>
</main>{footer(up,NOTE)}</body></html>'''
    extra='<link rel="stylesheet" href="../assets/atlas/atlas.css?v=1"><script defer src="../assets/atlas/atlas.js?v=1"></script>'
    (ROOT/'neighborhoods/index.html').write_text(head(up,'neighborhoods/','22 North Texas neighborhoods, from above | Mallory Adams',extra).replace('<!--/shell-->',f'<script defer src="../assets/flyover.js?v={V}"></script><!--/shell-->')+body)
def patch(path):
    f=ROOT/path/'index.html';h=f.read_text();up='../'*path.count('/')
    h=re.sub(r'<!--shell-->.*?<!--/shell-->','',h,flags=re.S);h=re.sub(r'<meta name="description"[^>]*>','',h)
    title=html.unescape(re.search(r'<title>(.*?)</title>',h,re.S)[1]).replace(' · Design preview','');h=re.sub(r'<title>.*?</title>',f'<title>{e(title)}</title>',h,flags=re.S)
    if SITE: h=re.sub(r'<meta name="robots"[^>]*>','',h)
    h=h.replace('content="no-referrer"','content="strict-origin-when-cross-origin"',1) if '<meta name="referrer"' in h else h
    intent={'home-check/':'property','my-home/':'own','sell/':'sell','buy/':'buy','first-home-night/':'buy'}.get(path,'general')
    h=re.sub(r'<header class="nav">.*?</header>',lambda m:header(up,path,intent),h,count=1,flags=re.S)
    h=re.sub(r'<footer class="footer">.*?</footer>',lambda m:footer(up,NOTE),h,count=1,flags=re.S)
    h=h.replace('about/#connect','connect/?intent='+intent)
    fly=f'<script defer src="{up}assets/flyover.js?v={V}"></script>' if path=='home-check/' else ''
    h=h.replace('</head>',shell(up,path,title).replace('<!--/shell-->',fly+'<!--/shell-->')+'</head>',1)
    h=re.sub(r'assets/address-search\.(js|css)\?v=\d+',rf'assets/address-search.\1?v={V}',h);h=re.sub(r'assets/lead-intake\.js\?v=\d+',f'assets/lead-intake.js?v={V}',h)
    f.write_text(h)
if __name__=='__main__':
    if '--overwrite-guides' not in sys.argv:
        sys.exit('Stopped: this script predates the current guides. Running it replaces their titles, descriptions and structured data\nwith older text on 32 pages. To launch, use tools/launch.py. To run it anyway, add --overwrite-guides.')
    for s,p in D.P.items(): guide(s,p)
    hub()
    for p in ['','home-check/','my-home/','sell/','buy/','about/','connect/','first-home-night/','privacy/']: patch(p)
    if SITE:
        urls=[*DESC,*[f'neighborhoods/{s}/' for s in D.P]]
        (ROOT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f'<url><loc>{SITE}/{u}</loc></url>' for u in urls)+'</urlset>')
        (ROOT/'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n')
    print('built',len(D.P),'guides')
