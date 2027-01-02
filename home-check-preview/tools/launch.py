#!/usr/bin/env python3
"""Makes the launch copy of the site without changing a word of the pages in this repo.
   python3 tools/launch.py --site https://DOMAIN --broker "NAME AS TREC LISTS IT" --iabs files/iabs.pdf --out /path/to/new/folder
   Writes canonicals, og:url, sitemap.xml and robots.txt, points structured data at the new domain and lets search engines in.
   Stops if preview wording is still on any page. --draft lists those pages and builds anyway, still hidden from search."""
import argparse,html,pathlib,re,shutil,sys
ROOT=pathlib.Path(__file__).resolve().parent.parent
OLD='https://txasc.github.io/DONNA-M/home-check-preview'
LEFTOVER=['Design preview','design preview','HeyGen film proof','Review copy','waiting on the broker','Brokerage name to be added','Nothing is saved or sent','do not send anything yet']
a=argparse.ArgumentParser();a.add_argument('--site',required=True);a.add_argument('--broker',default='');a.add_argument('--iabs',default='');a.add_argument('--out',required=True);a.add_argument('--draft',action='store_true');a=a.parse_args()
site=a.site.rstrip('/');out=pathlib.Path(a.out).resolve()
if not re.fullmatch(r'https://[a-z0-9.-]+',site):sys.exit('--site must be a bare https address, such as https://example.com')
if out.exists() and any(out.iterdir()):sys.exit('--out must be a new or empty folder')
if ROOT==out or ROOT in out.parents:sys.exit('--out must be outside this site folder')
if not a.draft and not(a.broker and a.iabs):sys.exit('Texas requires the brokerage name and the IABS form. Add --broker and --iabs.')
if a.iabs and not (ROOT/a.iabs).is_file():sys.exit('IABS form not found at '+a.iabs)
shutil.copytree(ROOT,out,dirs_exist_ok=True,ignore=shutil.ignore_patterns('tools','README.md','__pycache__'))
urls=[];left={}
for f in sorted(out.rglob('index.html')):
    rel=f.parent.relative_to(out).as_posix();path='' if rel=='.' else rel+'/';url=f'{site}/{path}';s=f.read_text()
    up='../'*len(f.parent.relative_to(out).parts)
    if a.broker:s=s.replace('<span>Brokerage name to be added before launch</span>',f'<span>{html.escape(a.broker)}</span>')
    if a.iabs:s=s.replace('<span>TREC Information About Brokerage Services (waiting on the broker’s form)</span>',f'<a href="{up}{html.escape(a.iabs)}">Texas Real Estate Commission Information About Brokerage Services</a>')
    s=s.replace(OLD,site)
    s=re.sub(r'<link rel="canonical"[^>]*>|<meta property="og:url"[^>]*>','',s)
    s=s.replace('</title>',f'</title><link rel="canonical" href="{url}"><meta property="og:url" content="{url}">',1)
    if not a.draft:s=re.sub(r'<meta name="robots"[^>]*>','',s)
    hit=[w for w in LEFTOVER if w in s]
    if hit:left[path or '(home)']=hit
    f.write_text(s);urls.append(url)
(out/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f'<url><loc>{u}</loc></url>' for u in urls)+'</urlset>\n')
(out/'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {site}/sitemap.xml\n')
if left:
    words=sorted({w for h in left.values() for w in h});print(f'Preview wording is still on {len(left)} pages:');[print(f'  "{w}": {sum(w in h for h in left.values())}') for w in words]
    if not a.draft:shutil.rmtree(out);sys.exit('Not built. Remove that wording first, or add --draft.')
print(f'Built {len(urls)} pages in {out}'+(' as a hidden draft' if a.draft else ''))
