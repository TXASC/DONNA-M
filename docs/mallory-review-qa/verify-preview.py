from pathlib import Path
from lxml import html
from urllib.parse import urlsplit,unquote
import posixpath,sys,json,re,hashlib,subprocess
root=Path(sys.argv[1]).resolve()
docs={p.relative_to(root).as_posix():html.fromstring(p.read_text()) for p in root.rglob('index.html')}
assert len(docs)==40
slugs={k.split('/')[1] for k in docs if k.startswith('neighborhoods/') and k.count('/')==2}
assert len(slugs)==28
errors=[];counts={'local links':0,'anchors':0,'assets':0}
ids={p:set(d.xpath('//*[@id]/@id')) for p,d in docs.items()}
valid={p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
def check(p,h,a):
 if not h or h=='#':return
 u=urlsplit(h)
 if u.scheme or u.netloc:return
 dest=posixpath.normpath(posixpath.join(posixpath.dirname(p),unquote(u.path))) if u.path else p
 if dest=='.':dest='index.html'
 if dest not in docs and dest+'/index.html' in docs:dest+='/index.html'
 if dest not in valid:errors.append((p,'missing '+a,h,dest))
 elif dest in docs and u.fragment:
  counts['anchors']+=1
  # sample hash is handled by My Home explicitly, not a DOM anchor.
  if u.fragment not in ids[dest] and (dest,u.fragment)!=('my-home/index.html','sample'):errors.append((p,'missing fragment',h))
 counts['local links' if a=='href' else 'assets']+=1
for p,d in docs.items():
 if d.xpath('//meta[@name="robots"]/@content')!=['noindex,nofollow,noarchive']:errors.append((p,'review gate'))
 if len(d.xpath('//link[contains(@href,"scene-led.css?v=2")]'))!=1:errors.append((p,'palette css'))
 if len(d.xpath('//script[@id="scene-palette"]'))!=1:errors.append((p,'palette config'))
 if len(d.xpath('//*[@id]/@id'))!=len(ids[p]):errors.append((p,'duplicate ID'))
 for attr,query in [('href','//a[@href]|//link[@href]'),('src','//img[@src]|//script[@src]|//video[@src]|//source[@src]'),('poster','//video[@poster]'),('data-sheet','//*[@data-sheet]'),('data-src','//img[@data-src]|//source[@data-src]|//video[@data-src]'),('data-film-src','//*[@data-film-src]')]:
  for e in d.xpath(query):check(p,e.get(attr),attr)
for slug in slugs:
 p=f'neighborhoods/{slug}/index.html'; d=docs[p]
 if not d.xpath(f'//a[contains(@href,"plan-a-visit/?area={slug}")]'):errors.append((p,'plan route missing'))
 if not d.xpath('//meta[@property="og:title"]'):errors.append((p,'OG title missing'))
 if not d.xpath('//a[contains(@href,"connect/?")]'):errors.append((p,'contact route missing'))
# Exact list of local film frame assets: prevent regressions in the deferred pipeline.
film_pages=0
for p,d in docs.items():
 for v in d.xpath('//video[@data-film-src]'):
  film_pages+=1
  assert not v.get('src') and v.get('preload')=='none' and not v.xpath('./source[@src]'),p
  mpath=(root/posixpath.dirname(p)/v.get('data-film-src')).resolve()
  manifest=mpath.with_name(mpath.stem+'-frames')/'manifest.json'
  if not manifest.exists():errors.append((p,'missing frame manifest'))
  else:
   m=json.loads(manifest.read_text());frames=sum(x['count'] for x in m['sheets'])
   if frames!=m['frames'] or any(not (manifest.parent/x['file']).is_file() for x in m['sheets']):errors.append((p,'incomplete atlas sheets'))
assert film_pages==24,film_pages
a=docs['neighborhoods/index.html']
if a.xpath('//script[contains(@src,"maplibre")]|//link[contains(@href,"maplibre")]'):errors.append(('atlas','eager 3D request'))
for region in ['metro','dallas','downtown','corridor']:
 for suffix in ['static-lines.svg','static-lines-small.svg','static-render.webp','static-render-small.webp','static-aerial.webp','static-aerial-small.webp']:
  asset='assets/atlas/geo/'+region+'-'+suffix
  if asset not in valid:errors.append(('atlas','missing deferred raster/line asset',asset))
cfg=next((json.loads(s) for s in a.xpath('//script[@type="application/json"]/text()') if '"points"' in s),None)
if cfg and 'points' in cfg:
 assert len(cfg['views'])==4 and len(cfg['points'])==40
 for point in cfg['points'].values():
  if point.get('guide') and point['guide'] not in slugs:errors.append(('atlas','unknown guide',point['guide']))
# Check JS syntax for our owned scripts, excluding upstream vendor and library.
for f in root.glob('assets/*.js'):
 r=subprocess.run(['node','--check',str(f)],capture_output=True,text=True)
 if r.returncode: errors.append((str(f.relative_to(root)),'JS syntax',r.stderr[-180:]))
for f in (root/'assets/atlas').glob('*.js'):
 r=subprocess.run(['node','--check',str(f)],capture_output=True,text=True)
 if r.returncode: errors.append((str(f.relative_to(root)),'JS syntax',r.stderr[-180:]))
print('review pages',len(docs),'guides',len(slugs),counts,'errors',len(errors))
for e in errors: print(e)
assert not errors
