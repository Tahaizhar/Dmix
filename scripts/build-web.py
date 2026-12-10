# Builds the web version of D·MIX that runs without a server (GitHub Pages: docs/index.html).
# Usage:  python3 scripts/build-web.py            (writes docs/index.html)
#         python3 scripts/build-web.py OUT.html   (writes another file)
# Saved mixes, playlists and moments stay in the visitor's browser (localStorage).
import re, base64, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
P = str(ROOT / 'public') + '/'
OUT = sys.argv[1] if len(sys.argv) > 1 else str(ROOT / 'docs' / 'index.html')
STATIC = len(sys.argv) <= 2 or sys.argv[2] != '--artifact'
home=open(P+'index.html').read(); studio=open(P+'studio.html').read(); css=open(P+'css/dmix.css').read()
js=open(P+'js/studio.js').read(); lab=open(P+'js/lab.js').read(); vis=open(P+'js/visuals.js').read(); know=open(P+'js/knowit.js').read()
logo_uri='data:image/svg+xml;base64,'+base64.b64encode(open(P+'logo.svg').read().strip().encode()).decode()
def rep(s,a,b):
    assert a in s, ('MISSING', a[:80]); return s.replace(a,b,1)
js=rep(js,'const HAS_SERVER = true;','const HAS_SERVER = false;')
if STATIC:  # plain web hosting: normal browser downloads, lyrics allowed
    js=rep(js,"async function download(filename, data) {\n  if (HAS_SERVER) {","async function download(filename, data) {\n  if (HAS_SERVER || !dl) {")
    js=rep(js,"${HAS_SERVER ? '<button class=\"btn sm\" data-act=\"dl\"","${true ? '<button class=\"btn sm\" data-act=\"dl\"")
    know=rep(know,"${X.HAS_SERVER ? 'The speech model","${true ? 'The speech model")
i=js.index('/* DATA-START'); j=js.index('/* DATA-END */')+len('/* DATA-END */')
js=js[:i]+open(ROOT / 'scripts' / 'web' / 'data-browser.js').read().strip()+js[j:]
mode_head=re.search(r'<script>try\{document\.documentElement.*?</script>',home).group(0)
homestyle=re.search(r'<style>(.*?)</style>',home,re.S).group(1)
homebody=re.search(r'<body>(.*?)<script>',home,re.S).group(1)
homescript=re.search(r'<script>\n\{(.*?)</script>',home,re.S).group(0)[len('<script>'):-len('</script>')]
homebody=homebody.replace('href="/studio#pro"','href="#pro"').replace('href="/studio#lab"','href="#lab"').replace('href="/studio"','href="#studio"').replace('src="/logo.svg"','src="'+logo_uri+'"').replace('class="brand" href="/"','class="brand" href="#home"')
homebody='<div id="home-view">\n'+homebody.strip()+'\n</div>\n'
studiobody=re.search(r'<body>(.*?)<script src',studio,re.S).group(1)
studiobody=studiobody.replace('src="/logo.svg"','src="'+logo_uri+'"').replace('class="brand" href="/"','class="brand" href="#home"')
studiobody=re.sub(r'\n\s*<button class="btn sm" role="tab" data-src="(local|jamendo|archive|ccmixter)"[^\n]*</button>','',studiobody)
studiobody=rep(studiobody,'<div class="topright">','<div class="topright">\n    <a class="snav" href="#home">Home</a>')
# (WAV button stays; the studio hides it in the live build)
studiobody='<div id="studio-view" hidden>\n'+studiobody.strip()+'\n</div>\n'
router="""
{
  const STUDIO = ['#studio', '#lab', '#search-sec', '#playlists', '#visuals', '#library', '#pro', '#know'];
  const show = () => {
    const h = location.hash, studio = STUDIO.includes(h);
    document.getElementById('studio-view').hidden = !studio;
    document.getElementById('home-view').hidden = studio;
    const el = studio && h !== '#studio' ? document.querySelector(h) : null;
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' })); else window.scrollTo(0, 0);
  };
  window.addEventListener('hashchange', show);
  show();
}
"""
out=f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
{mode_head}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>D·MIX – Do it yourself</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap" rel="stylesheet">
<style>
{css}
{homestyle}
a.snav{{color:var(--quiet);text-decoration:none;padding:10px 6px}}a.snav:hover{{color:var(--ink)}}
</style>
</head>
<body>
{homebody}
{studiobody}
<script>
{homescript}
{router}
</script>
<script>
{js}
</script>
<script>
{lab}
</script>
<script>
{know}
</script>
<script>
{vis}
</script>
</body>
</html>
"""
pathlib.Path(OUT).parent.mkdir(parents=True, exist_ok=True)
open(OUT,'w').write(out)
print('wrote', OUT, len(out), 'bytes')
