#!/usr/bin/env python3
"""Port the marketing boards from the design canvas into Next.js content fragments + one CSS file.
Usage: python3 scripts/port-marketing.py <design-dir>   (one-off tool; output is committed)"""
import re, sys, json, os
src = sys.argv[1]
pages = {'Landing':'home','Problems':'problems','Solutions':'solutions','Pricing':'pricing','About':'about',
         'Contact':'contact','Privacy':'privacy','Terms':'terms','SecurityData':'security',
         'Training':'training','TrainingStart':'training-start','TrainingImport':'training-import','TrainingReceive':'training-receive','TrainingPutaway':'training-putaway','TrainingPick':'training-pick','TrainingDeliver':'training-deliver','TrainingCount':'training-count','TrainingApprove':'training-approve'}
routes = {'Landing':'/','Problems':'/problems','Solutions':'/solutions','Pricing':'/pricing','About':'/about',
          'Contact':'/contact','Privacy':'/privacy','Terms':'/terms','SecurityData':'/security',
          'Login':'/login','Register':'/register','Training':'/training','TrainingStart':'/training/start','TrainingImport':'/training/import','TrainingReceive':'/training/receive','TrainingPutaway':'/training/putaway','TrainingPick':'/training/pick','TrainingDeliver':'/training/deliver','TrainingCount':'/training/count','TrainingApprove':'/training/approve'}
out = 'src/content/marketing'
seen=set(); css=[]
meta={}
for name,slug in pages.items():
    t=open(f'{src}/{name}.dc.html').read()
    title=re.search(r'<title>(.*?)</title>',t).group(1)
    for m in re.finditer(r'<style>(.*?)</style>',t,re.S):
        depth=0; cur=''
        for ch in m.group(1):
            cur+=ch
            if ch=='{': depth+=1
            elif ch=='}':
                depth-=1
                if depth==0:
                    k=cur.strip()
                    if k and k not in seen and k!='body{margin:0}':
                        seen.add(k); css.append(k)
                    cur=''
    b=t[t.find('</helmet>')+9:]
    b=b[:b.find('</x-dc>')]
    b=re.sub(r'<nav class="lp-nav".*?</nav>','',b,flags=re.S)
    b=re.sub(r'<section class="lp-cta".*?</section>','',b,flags=re.S)
    b=re.sub(r'<footer class="lp-foot".*?</footer>','',b,flags=re.S)
    b=b.replace('<div class="lp">','',1)
    b=b.rstrip()
    if b.endswith('</div>'): b=b[:-6]
    b=re.sub(r'<form class="l3-form".*?</form>','<!--LEADFORM-->',b,flags=re.S)
    def link(m):
        n=m.group(1)
        return 'href="'+routes.get(n,'/')+(m.group(2) or '')+'"'
    b=re.sub(r'href="([A-Za-z]+)\.dc\.html(#[^"]*)?"',link,b)
    b=re.sub(r'href="img/training/([\w-]+)\.png"',r'href="/img/training/\1.webp"',b)
    b=re.sub(r'src="img/training/([\w-]+)\.png"',r'src="/img/training/\1.webp"',b)
    parts=[p.strip() for p in b.split('<!--LEADFORM-->')]
    if len(parts)==2:
        # Hộp chứa form: <section><div.l-w> intro <div.l3-two> [info] [FORM] </div></div></section> rest.
        # Tách thành 4 đoạn cân thẻ để React dựng lại khung và chèn form thật vào giữa.
        a,rest=parts
        k=a.index('<div class="l3-two">')
        head=a[:k]; head=head[head.rfind('<section'):]; pre=a[:a.rfind('<section')]
        info=a[k+len('<div class="l3-two">'):]
        tail=rest[len('</div></div></section>'):] if rest.startswith('</div></div></section>') else rest
        sec=re.match(r'<section class="([^"]*)" id="([^"]*)"><div class="l-w">',head)
        meta_extra={'sectionClass':sec.group(1),'sectionId':sec.group(2)}
        intro=head[sec.end():]
        parts=[pre.strip(),intro.strip(),info.strip(),tail.strip()]
    for i,p in enumerate(parts):
        open(f'{out}/{slug}.{i}.html','w').write(p+'\n')
    meta[slug]={'title':title,'parts':len(parts),**(meta_extra if len(parts)==4 else {})}
open('src/styles/marketing.css','w').write('/* Generated from design boards by scripts/port-marketing.py, then maintained by hand. */\nbody{margin:0}\n'+'\n'.join(css)+'\n')
json.dump(meta,open(f'{out}/meta.json','w'),ensure_ascii=False,indent=1)
print(meta)
