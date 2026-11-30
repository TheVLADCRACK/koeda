"""Refonte des maquettes de l'app livreur (D-00 à D-15, sauf D-04 gardé) — génère le HTML et l'insère dans maquette.html."""
import re, sys

PATH = sys.argv[1]
src = open(PATH, encoding='utf-8').read()

CSS = r"""
/* ===== App livreur · refonte du 29/11/2026 (inspirée de la référence du porteur, charte Koeda indigo) ===== */
.v2{--bdx:#DDE1E7;--b:#FFFFFF;--s:#FFFFFF;--s2:#F4F5F8;--s3:#EEF0F4;--bd:#E4E7EC;--tx:#111318;--tx2:#4E505C;--tx3:#666C7B;--ac:#2B44D9;--ach:#1F33B3;--onac:#FFFFFF;--acs:#EBEEFC;--ink:#0E1747;--ok:#157E46;--oks:#E8F8EF;--okb:#157E46;--er:#D5182F;--ers:#FDECEE;--warn:#9A6306;--warns:#FEF4E2;--info:#0369A1;--infos:#E0F2FE;--vio:#6C48FC;--vios:#F1EDFF;--wa:#1C9E50;--nav:#111318}
.v2.dark{--bdx:#333A48;--b:#0B0D12;--s:#151922;--s2:#11141B;--s3:#1B202B;--bd:#262C38;--tx:#F3F5F8;--tx2:#B4BAC6;--tx3:#8F96A5;--ac:#8392E9;--ach:#9AA7EE;--onac:#0B0D12;--acs:rgba(131,146,233,.16);--ink:#0E1747;--ok:#4ADE80;--oks:rgba(74,222,128,.13);--okb:#22C55E;--er:#FB7185;--ers:rgba(251,113,133,.13);--warn:#FBBF24;--warns:rgba(251,191,36,.13);--info:#7DD3FC;--infos:rgba(14,165,233,.16);--vio:#B9A7FF;--vios:rgba(124,92,252,.18);--nav:#1B202B}
.v2 .vx{flex:1;min-height:0;overflow:auto;padding:4px 20px 120px;display:flex;flex-direction:column;gap:18px}
.v2 .vx.nonav{padding-bottom:20px}
/* En-tête */
.vhead{display:flex;align-items:center;gap:12px}
.vav{width:46px;height:46px;border-radius:50%;background:var(--acs);color:var(--ac);font-weight:700;font-size:15px;display:grid;place-items:center;flex:none}
.vhead b{display:block;font-size:17px;line-height:22px}
.vhead .loc{display:flex;gap:4px;align-items:center;font-size:13px;color:var(--tx3)}.vhead .loc .ico{width:14px;height:14px}
.vrb{width:46px;height:46px;border-radius:50%;border:1px solid var(--bd);background:var(--s);color:var(--tx);display:grid;place-items:center;flex:none;position:relative}
.vrb .dot{position:absolute;top:10px;right:11px;width:9px;height:9px;border-radius:50%;background:var(--er);box-shadow:0 0 0 2px var(--s)}
.vrb.solid{background:var(--ac);border-color:var(--ac);color:var(--onac)}
.vbar{display:grid;grid-template-columns:46px 1fr 46px;align-items:center;gap:8px}.vbar b{text-align:center;font-size:17px}
.vbar .back{width:46px;height:46px;display:grid;place-items:center;color:var(--tx)}
.vlogo{height:20px;width:auto;color:var(--tx)}
.vtopl{display:flex;align-items:center;height:28px;margin-bottom:-6px}
.v2 .vx>*{flex:none}
/* Carte de marque (comme « Your Balance » de la référence, en indigo très foncé) */
.vhero{border-radius:24px;padding:18px;background:var(--ink);color:#fff;display:grid;gap:16px;position:relative;overflow:hidden}
.vhero::after{content:"";position:absolute;right:-50px;top:-60px;width:180px;height:180px;border-radius:50%;background:rgba(131,146,233,.18)}
.vhero .lb{font-size:13px;opacity:.75}
.vhero .amt{display:flex;align-items:center;gap:10px;font-size:clamp(28px,9cqw,34px);line-height:1.15;font-weight:700;letter-spacing:-.02em}.vhero .amt .ico{width:20px;height:20px;opacity:.8}
.vhero .top{display:flex;justify-content:space-between;align-items:flex-start;position:relative;z-index:1}
.vchip{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;border-radius:999px;padding:6px 12px;background:#fff;color:var(--ink)}
.vhero .acts{display:grid;grid-template-columns:1fr 1fr;gap:10px;position:relative;z-index:1}
.vpb{height:48px;border-radius:12px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:600;border:0;font-family:inherit}
.vhero .vpb{background:#fff;color:var(--ink);border:1px solid rgba(255,255,255,.4)}
/* Recherche */
.vsearch{display:flex;align-items:center;gap:10px;height:52px;border-radius:12px;border:1px solid var(--bd);background:var(--s);padding:0 6px 0 18px;color:var(--tx3);font-size:15px}
.vsearch .grow{flex:1}.vsearch .vrb{width:40px;height:40px}
/* Sections */
.vsec{display:flex;justify-content:space-between;align-items:center}.vsec b{font-size:17px}.vsec a{font-size:14px;color:var(--ac);font-weight:500}
.vcard{border-radius:20px;background:var(--s2);padding:16px;display:grid;gap:14px}
.vrow2{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:start}
.vk{display:block;font-size:12px;color:var(--tx3)}.vv{display:block;font-size:15px;font-weight:600;margin-top:2px}.vv.big{font-size:19px}.vsm{display:block;font-size:12px;color:var(--tx3);margin-top:1px}
.vst{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;border-radius:999px;padding:6px 12px;white-space:nowrap}
.vst.run{background:var(--infos);color:var(--info)}.vst.ok{background:var(--oks);color:var(--ok)}.vst.ko{background:var(--ers);color:var(--er)}.vst.nx{background:var(--s3);color:var(--tx2)}.vst.vio{background:var(--vios);color:var(--vio)}.vst.warn{background:var(--warns);color:var(--warn)}
.vst.dotted::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
/* Frise de suivi (Lancée → En route → Livrée) */
.vtrack{display:grid;grid-template-columns:auto 1fr auto 1fr auto;align-items:center}
.vtrack i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;box-sizing:border-box;border:2px solid var(--ac);background:var(--s);color:var(--ac)}
.vtrack i.on{background:var(--ac);color:var(--onac)}.vtrack i.off{border-color:var(--bd);background:var(--s3);color:transparent}
.vtrack i .ico{width:14px;height:14px}
.vtrack s{height:4px;background:var(--bd);border-radius:2px;margin:0 4px;position:relative;overflow:hidden}.vtrack s.on{background:var(--ac)}
.vtrack s.half::before{content:"";position:absolute;inset:0;width:50%;background:var(--ac)}
.vtrackl{display:grid;grid-template-columns:1fr 1fr 1fr;font-size:12px;color:var(--tx3);margin-top:-6px}.vtrackl span:nth-child(2){text-align:center}.vtrackl span:last-child{text-align:right}.vtrackl b{display:block;font-size:13px;color:var(--tx)}
/* Statistiques du jour */
.vstats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.vstats div{border-radius:16px;background:var(--s2);padding:12px;text-align:center}.vstats b{display:block;font-size:22px;line-height:28px}.vstats span{font-size:12px;color:var(--tx3)}
.vstats .ok b{color:var(--ok)}.vstats .ko b{color:var(--er)}
/* Petite carte de commande (2 colonnes, comme « Recent Activities ») */
.vmini{border-radius:20px;background:var(--s2);padding:14px 16px;display:grid;grid-template-columns:1fr auto;gap:10px 12px}
.vmini .r{text-align:right}
/* Barre flottante en pilule */
.vnav{position:absolute;left:50%;bottom:30px;transform:translateX(-50%);display:flex;gap:6px;padding:6px;border-radius:999px;background:#111318;box-shadow:0 14px 30px -10px rgba(0,0,0,.45);z-index:5}
.vnav a{height:52px;min-width:52px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:8px;color:rgba(255,255,255,.72);background:rgba(255,255,255,.08)}
.vnav .ico{width:22px;height:22px}
.vnav a.on{background:#fff;color:#111318;padding:0 18px 0 6px;font-weight:600;font-size:14px}
.vnav a.on .ico{width:40px;height:40px;padding:9px;box-sizing:border-box;border-radius:50%;background:var(--ac);color:#fff}
.dphone.ios8 .vnav,.dphone.and .vnav{bottom:12px}.dphone.ios8 .vnav a,.dphone.and .vnav a{height:48px;min-width:48px}.dphone.ios8 .vnav a.on .ico,.dphone.and .vnav a.on .ico{width:38px;height:38px}
/* Fiche de commande */
.vid{display:flex;align-items:center;gap:12px}
.vid .pk{width:52px;height:52px;border-radius:50%;background:var(--s2);display:grid;place-items:center;color:var(--tx);flex:none}
.vid .grow b{display:flex;align-items:center;gap:8px;font-size:19px}.vid .grow b .ico{width:18px;height:18px;color:var(--tx3)}
.vbig{height:56px;border-radius:12px;display:flex;align-items:center;justify-content:center;gap:10px;font-size:16px;font-weight:600;width:100%;border:0;font-family:inherit;background:var(--ac);color:var(--onac)}
/* DESIGN.md § 5.1 : principal indigo (une fois par zone), secondaire en contour, destructif rouge (plein, ou contour pour le cas moins grave) */
.vbig.ko{background:var(--s);color:var(--er);border:1.5px solid var(--er)}.vbig.ko.solid{background:var(--er);color:#fff;border:0}
.vbig.line,.vbig.ghost{background:var(--s);color:var(--tx);border:1px solid var(--bdx)}
.vbig .ico{width:20px;height:20px}
.vdet{border-radius:22px;background:var(--acs);padding:8px}
.vdet .h{display:flex;gap:8px;align-items:center;padding:8px 10px 10px;color:var(--tx2);font-size:15px}.vdet .h .ico{color:var(--ac)}
.vdet .in{border-radius:16px;background:var(--s);padding:4px 14px}
.vkv{display:flex;justify-content:space-between;gap:12px;padding:10px 0;font-size:14px}.vkv+.vkv{border-top:1px solid var(--s3)}
.vkv span{color:var(--tx2)}.vkv b{text-align:right}.vkv b.amt{font-size:17px}.vkv b.warn{color:var(--er);display:flex;gap:6px;align-items:center}
.vperson{display:flex;align-items:center;gap:12px;border-radius:20px;background:var(--acs);padding:12px 14px}
.vperson b{display:block;font-size:15px}.vperson span{font-size:13px;color:var(--tx3)}
.vperson .vrb{width:44px;height:44px;background:var(--s);border:0}.vperson .vrb.solid{background:var(--ac)}.vperson .vrb.wa{color:var(--wa)}
.vtl{border-radius:22px 22px 0 0;background:var(--s2);padding:14px 16px 0;display:grid;gap:0}
.vtl .grab{width:44px;height:4px;border-radius:2px;background:var(--tx);opacity:.7;justify-self:center;margin-bottom:12px}
.vev{display:grid;grid-template-columns:64px 22px 1fr;gap:10px;padding-bottom:14px;position:relative}
.vev .t{font-size:14px;font-weight:600}.vev .t small{display:block;font-size:11px;font-weight:400;color:var(--tx3)}
.vev i{width:22px;height:22px;border-radius:50%;background:var(--tx);color:var(--b);display:grid;place-items:center;z-index:1}.vev i .ico{width:12px;height:12px}
.vev i.off{background:var(--s);border:2px solid var(--bd)}
.vev::after{content:"";position:absolute;left:84px;top:22px;bottom:0;border-left:2px dotted var(--bd)}.vev:last-child::after{display:none}
.vev p{margin:0;font-size:13px;line-height:18px;color:var(--tx2)}
.vfoot{position:absolute;left:0;right:0;bottom:0;padding:12px 20px 30px;background:var(--b);border-top:1px solid var(--bd);display:grid;gap:10px;z-index:4}
.vfoot .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.dphone.ios8 .vfoot,.dphone.and .vfoot{padding-bottom:14px}
/* Onglets segmentés et listes */
.vseg{display:grid;grid-template-columns:1fr 1fr;padding:5px;border-radius:999px;background:var(--s2)}
.vseg a{height:42px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:14px;font-weight:600;color:var(--tx2)}
.vseg a.on{background:var(--s);color:var(--tx);box-shadow:0 1px 2px rgba(16,24,40,.08)}.v2.dark .vseg a.on{background:var(--s3)}
.vseg a span{min-width:22px;height:22px;border-radius:11px;background:var(--s3);display:grid;place-items:center;font-size:12px;padding:0 6px}.vseg a.on span{background:var(--ac);color:var(--onac)}
.vperiod{display:flex;gap:8px}.vperiod a{height:38px;padding:0 16px;border-radius:999px;border:1px solid var(--bd);display:flex;align-items:center;font-size:14px;font-weight:500;color:var(--tx2)}.vperiod a.on{background:var(--tx);color:var(--b);border-color:var(--tx)}
.vgroup{font-size:13px;font-weight:600;color:var(--tx3);text-transform:uppercase;letter-spacing:.06em;margin-bottom:-8px}
/* Feuilles du bas, avec fond flouté */
.vshade{position:absolute;inset:0;background:rgba(14,23,71,.28);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);z-index:8}
.vsheet{position:absolute;left:0;right:0;bottom:0;z-index:9;background:var(--s);border-radius:28px 28px 0 0;padding:12px 20px 30px;display:grid;gap:14px;box-shadow:0 -12px 40px rgba(16,24,40,.18)}
.dphone.ios8 .vsheet,.dphone.and .vsheet{padding-bottom:16px}
.vsheet .grab{width:44px;height:5px;border-radius:3px;background:var(--bd);justify-self:center}
.vsheet h3{margin:0;font-size:20px;line-height:26px;text-align:center}.vsheet p.c{margin:-8px 0 0;text-align:center;color:var(--tx3);font-size:14px}
.vic{width:60px;height:60px;border-radius:50%;display:grid;place-items:center;justify-self:center}.vic.ok{background:var(--oks);color:var(--ok)}.vic.ko{background:var(--ers);color:var(--er)}.vic.nx{background:var(--s3);color:var(--tx2)}.vic .ico{width:28px;height:28px}
.vobj{border-radius:16px;background:var(--s2);padding:12px 14px;display:flex;justify-content:space-between;gap:10px;font-size:14px}.vobj b{display:block}.vobj span{color:var(--tx3);font-size:13px}
.vfield{display:grid;gap:6px;font-size:13px;color:var(--tx2)}
.vin{height:56px;border-radius:12px;border:1.5px solid var(--bd);background:var(--s);display:flex;align-items:center;gap:10px;padding:0 20px;font-size:20px;font-weight:700;color:var(--tx)}.vin.focus{border-color:var(--ac);box-shadow:0 0 0 4px var(--acs)}.vin .suf{margin-left:auto;font-size:15px;font-weight:500;color:var(--tx3)}
.vin.sm{font-size:16px;font-weight:500;height:52px}
.vta{border-radius:20px;border:1.5px solid var(--bd);padding:12px 16px;min-height:84px;font-size:15px;color:var(--tx3);box-sizing:border-box}
.vchips{display:flex;flex-wrap:wrap;gap:8px}.vchips span{height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--bd);display:flex;align-items:center;font-size:14px;color:var(--tx2)}.vchips.scroll{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -20px;padding:0 20px}.vchips.scroll span{flex:none;white-space:nowrap}
.vchips span.on{border-color:var(--ac);background:var(--acs);color:var(--ac);font-weight:600}
.vcheck{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:500;min-height:44px}.vcheck .bx{width:24px;height:24px;border-radius:8px;border:1.5px solid var(--tx3);display:grid;place-items:center}.vcheck .bx.on{background:var(--ac);border-color:var(--ac);color:var(--onac)}.vcheck .bx .ico{width:14px;height:14px}
/* Activation */
.vcode{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}.vcode span{height:58px;border-radius:16px;background:var(--s2);display:grid;place-items:center;font-size:24px;font-weight:700}.vcode span.cur{background:var(--s);box-shadow:0 0 0 2px var(--ac),0 0 0 6px var(--acs)}
.vtel{display:flex;align-items:center;height:56px;border-radius:12px;background:var(--s2);padding:0 6px 0 6px;font-size:17px;font-weight:600}.vtel .cc{height:44px;border-radius:8px;background:var(--s);display:flex;align-items:center;gap:8px;padding:0 14px;font-size:15px;margin-right:12px}.vtel .flag{width:20px;height:14px;border-radius:3px}
/* Réglages */
.vlist{border-radius:20px;background:var(--s2);padding:4px 14px}
.vli{display:flex;align-items:center;gap:12px;min-height:56px;font-size:15px}.vli+.vli{border-top:1px solid var(--s3)}.vli .ico{color:var(--tx2)}.vli .grow{flex:1}.vli .val{color:var(--tx3);font-size:14px;display:flex;align-items:center;gap:4px}.vli.danger{color:var(--er)}.vli.danger .ico{color:var(--er)}
.vtgl{width:44px;height:26px;border-radius:999px;background:var(--bd);position:relative}.vtgl::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.2)}.vtgl.on{background:var(--ac)}.vtgl.on::after{left:21px}
/* Bandeaux */
.vban{display:flex;gap:10px;align-items:flex-start;border-radius:18px;padding:12px 14px;font-size:14px;line-height:20px}.vban .ico{width:20px;height:20px;flex:none;margin-top:1px}
.vban.off{background:var(--s3);color:var(--tx2)}.vban.err{background:var(--ers);color:var(--er)}.vban.warn{background:var(--warns);color:var(--warn)}.vban.ok{background:var(--oks);color:var(--ok)}.vban.info{background:var(--acs);color:var(--ac)}
"""

ICO = lambda n, cls='ico', st='': f'<svg class="{cls}"{st}><use href="#i-{n}"/></svg>'

def frame(body, size=(393, 852), cls='isl', dark=False):
    return (f'<div class="dphone {cls} ctl" style="--w:{size[0]}px;--h:{size[1]}px"><div class="dscreen"><div class="dapp v2{" dark" if dark else ""}">'
            f'<div class="dsb"><span class="num">14:32</span><span class="dsb-r"><span>4G</span>{ICO("wifi")}<span class="num">82 %</span></span></div>'
            f'{body}</div></div></div>')

def section(id_, title, data_title, phones, states='', note=''):
    ctl = ('<div class="dctl"><div class="seg" role="group" aria-label="Thème"><button data-theme="light" aria-pressed="true">Clair</button><button data-theme="dark" aria-pressed="false">Sombre</button></div>'
           '<div class="seg" role="group" aria-label="Taille d\'écran"><button data-size="360" aria-pressed="false">Android ancien · 360</button><button data-size="375" aria-pressed="false">iPhone 8 · 375</button><button data-size="393" aria-pressed="true">iPhone 14 · 393</button><button data-size="412" aria-pressed="false">Grand Android · 412</button></div></div>')
    return (f'<section class="screen" id="{id_}" data-title="{data_title}">\n'
            f'  <div class="screen-head"><div><div class="id">{id_}</div><h2>{title}</h2></div>{ctl}</div>\n'
            f'  <div class="screen-body"><div class="dwrap">{phones}</div></div>\n'
            + (f'  <div class="states">{states}</div>\n' if states else '')
            + (f'  <div class="note"><b>Règles</b> : {note}</div>\n' if note else '')
            + '  </div>\n</section>\n')

def nav(on):
    items = [('home', 'Accueil'), ('package', 'Commandes'), ('chart', 'Activité'), ('gear', 'Réglages')]
    return '<nav class="vnav" aria-label="Navigation">' + ''.join(
        f'<a class="on">{ICO(i)}{l}</a>' if l == on else f'<a aria-label="{l}">{ICO(i)}</a>' for i, l in items) + '</nav>'

def head():
    return ('<div class="vtopl"><svg class="vlogo" viewBox="0 0 1718 422" aria-label="Koeda"><use href="#k-lock"/></svg></div>'
            f'<div class="vhead"><span class="vav">PE</span><div class="grow"><b>Bonjour Paul</b><span class="loc">{ICO("pin")}MTJ Livraison · Douala</span></div>'
            f'<span class="vrb" aria-label="Notifications">{ICO("bell")}<i class="dot"></i></span></div>')

def track(step):  # 1 en route (dès réception), 2 livrée
    on = f'<i class="on">{ICO("check")}</i>'
    end = on if step >= 2 else '<i class="off"></i>'
    bar = '<s class="on"></s>' if step >= 2 else '<s class="half"></s>'
    return (f'<div class="vtrack" style="grid-template-columns:auto 1fr auto">{on}{bar}{end}</div>'
            f'<div class="vtrackl num" style="grid-template-columns:1fr 1fr"><span><b>En route</b>depuis 09 h 40</span><span style="text-align:right"><b>Livrée</b>{"11 h 15" if step >= 2 else "en attente"}</span></div>')

def mini(id_, part, item, place, amt, st, stc):
    return (f'<div class="vmini num"><div><span class="vk">{id_}</span><span class="vv">{part}</span><span class="vsm">{item} · {place}</span></div>'
            f'<div class="r"><span class="vk">À collecter</span><span class="vv">{amt}</span></div>'
            f'<div><span class="vst {stc} dotted">{st}</span></div><div class="r"><span class="vk">&nbsp;</span></div></div>')

# ---------- Écrans ----------
home_body = ('<div class="vx">' + head() +
    f'<div class="vhero num"><div class="top"><div><span class="lb">À remettre à la caisse</span><div class="amt">128 400 F</div></div><span class="vchip">{ICO("coins")}1 800 F</span></div>'
    f'<div class="acts"><button class="vpb">{ICO("cash")}Ma caisse</button><button class="vpb">{ICO("call")}Agence</button></div></div>'
    f'<div class="vsearch">{ICO("search")}<span class="grow">Chercher une commande</span><span class="vrb solid">{ICO("filter")}</span></div>'
    '<div class="vstats num"><div class="ok"><b>9</b><span>Livrées</span></div><div class="ko"><b>1</b><span>Échecs</span></div><div><b>0</b><span>Annulées</span></div></div>'
    '<div class="vsec"><b>Prochaine livraison</b><a>Ouvrir</a></div>'
    f'<div class="vcard num"><div class="vrow2"><div><span class="vk">Commande</span><span class="vv">MTJ-1265</span></div><span class="vst run">En route</span></div>'
    '<div class="vrow2"><div><span class="vk">Partenaire</span><span class="vv">Kanga Shop</span><span class="vsm">Powerbank × 1</span></div><div style="text-align:right"><span class="vk">Livraison</span><span class="vv">Jouvence</span><span class="vsm">avant 15 h</span></div></div>'
    + track(1) + '</div>'
    '<div class="vsec"><b>À livrer ensuite</b><a>Tout voir</a></div>'
    + mini('MTJ-1266', 'Skine Beauty', 'Écouteurs × 2', 'Bépanda', '25 800 F', 'Avant 16 h', 'warn')
    + '</div>' + nav('Accueil'))

D00 = section('D-00', "Tailles d'écran", "Tailles d'écran responsive app livreur Android iPhone",
    ''.join(f'<figure class="dfig">{frame(home_body, s, c)}<figcaption><b>{n}</b>{s[0]} × {s[1]}</figcaption></figure>'
            for n, s, c in [('Android ancien', (360, 640), 'and'), ('iPhone 8', (375, 667), 'ios8'), ('iPhone 14', (393, 852), 'isl'), ('Grand Android', (412, 915), 'and')]),
    note="DESIGN.md § 4.3. Conçue sur 360 × 640, fluide jusqu'à 430. La barre flottante et les boutons d'issue gardent 48 px de zone tactile minimale à toutes les tailles.")

D01 = section('D-01', 'Activation par code', "Activation app livreur numéro et code",
    frame('<div class="vx nonav" style="padding-top:28px">'
          '<svg class="vlogo" viewBox="0 0 1718 422" aria-label="Koeda" style="height:26px;align-self:center"><use href="#k-lock"/></svg>'
          '<div style="text-align:center"><h1 class="dh1">Bienvenue sur Koeda</h1><p style="margin:6px 0 0;color:var(--tx3)">Entrez votre numéro et le code à 6 chiffres donné par votre agence.</p></div>'
          '<div class="vfield">Votre numéro<div class="vtel num"><span class="cc"><svg class="flag"><use href="#f-cm"/></svg>+237 ▾</span>6 99 45 12 30</div></div>'
          '<div class="vfield">Code d\'activation<div class="vcode num"><span>4</span><span>8</span><span>2</span><span class="cur">9</span><span></span><span></span></div></div>'
          f'<button class="vbig">Se connecter{ICO("chev-r")}</button>'
          '<p style="margin:0;text-align:center;font-size:13px;color:var(--tx3)">Code valable 10 minutes. Pas de code ? Demandez-en un nouveau à votre agence.</p></div>'),
    states=('<div class="state"><span class="cap">Code faux</span><div class="vban err" style="background:#FDECEE;color:#D5182F">'
            f'{ICO("alert")}Code incorrect. Il vous reste 4 essais.</div></div>'
            '<div class="state"><span class="cap">Numéro collé avec indicatif</span><div class="vban info" style="background:#EBEEFC;color:#2B44D9">'
            f'{ICO("info")}« +237 6 99 45 12 30 » règle seul le pays et le numéro.</div></div>'),
    note="CDC 7.4. Indicatif au choix (Cameroun par défaut, mémorisé) ; numéro mis en forme pendant la saisie ; coller le code remplit les 6 cases. Avant le code, seul le logo Koeda s'affiche.")

D02 = section('D-02', 'Autorisations', "Autorisations notifications app livreur",
    frame('<div class="vx nonav" style="padding-top:20px">'
          f'<span class="vic ok" style="width:72px;height:72px;background:var(--acs);color:var(--ac)">{ICO("bell")}</span>'
          '<div style="text-align:center"><h1 class="dh1">Ne ratez aucune commande</h1><p style="margin:6px 0 0;color:var(--tx3)">Koeda sonne dès qu\'une commande vous est lancée, même téléphone verrouillé.</p></div>'
          f'<div class="vlist"><div class="vli">{ICO("bell")}<span class="grow">Notifications et son</span><span class="vtgl on"></span></div>'
          f'<div class="vli">{ICO("lock")}<span class="grow">Afficher sur l\'écran verrouillé</span><span class="vtgl on"></span></div>'
          '</div>'
          '<div class="grow" style="flex:1"></div>'
          f'<button class="vbig">Autoriser{ICO("chev-r")}</button><button class="vbig ghost">Plus tard</button></div>'),
    note="CDC 8.5.3. La demande native du téléphone s'ouvre au toucher de « Autoriser » ; refusée, un bandeau le rappelle sur l'accueil.")

D03 = section('D-03', 'Accueil · tableau de bord', "Accueil · tableau de bord app livreur", frame(home_body),
    states=('<div class="state"><span class="cap">Aucune commande</span><div class="vban off" style="background:#EEF0F4;color:#4E505C">'
            f'{ICO("package")}Pas de commande pour le moment. Vous serez prévenu avec un son dès qu\'une commande arrive.</div></div>'),
    note="DESIGN.md § 4.3. Carte de marque « À remettre » (œil pour masquer le montant), deux actions (rayon 12), recherche, chiffres du jour, prochaine livraison avec frise En route → Livrée (la commande reçue part aussitôt « en route »), commande suivante. Barre flottante en pilule : l'onglet actif porte son libellé.")

fiche_body = ('<div class="vx nonav" style="padding-bottom:180px">'
    f'<div class="vbar"><span class="back">{ICO("chev-l")}</span><b>Commande</b><span></span></div>'
    f'<div class="vid num"><span class="pk">{ICO("package")}</span><div class="grow"><span class="vk">Commande</span><b>MTJ-1265 {ICO("copy")}</b></div><span class="vst run">En route</span></div>'
    + track(1) +
    f'<div class="vdet num"><div class="h">{ICO("bike")}Détails de la livraison</div><div class="in">'
    '<div class="vkv"><span>Client</span><b>6 99 94 91 01</b></div>'
    '<div class="vkv"><span>Lieu</span><b>Jouvence, après la pharmacie</b></div>'
    '<div class="vkv"><span>Produit</span><b>Powerbank 10 000 mAh × 1</b></div>'
    '<div class="vkv"><span>Heure</span><b>avant 15 h</b></div>'
    '<div class="vkv"><span>À collecter</span><b class="amt">13 900 F</b></div>'
    f'<div class="vkv"><span>Note</span><b class="warn">{ICO("alert")}Appeler avant</b></div></div></div>'
    f'<div class="vperson"><span class="vav">KS</span><div class="grow"><b>Kanga Shop</b><span>Partenaire</span></div><span class="vrb wa">{ICO("wa")}</span><span class="vrb solid">{ICO("call")}</span></div>'
    '<div class="vtl num"><span class="grab"></span>'
    f'<div class="vev"><span class="t">09 h 16<small>Aujourd\'hui</small></span><i>{ICO("check")}</i><p>Commande créée par l\'agence.</p></div>'
    f'<div class="vev"><span class="t">09 h 40<small>Aujourd\'hui</small></span><i>{ICO("check")}</i><p>Lancée pour vous.</p></div>'
    '<div class="vev"><span class="t">—</span><i class="off"></i><p>Livraison au client.</p></div></div>'
    '</div>')
fiche_foot = (f'<div class="vfoot"><button class="vbig">{ICO("check")}Livrée</button>'
              f'<div class="two"><button class="vbig ko">{ICO("x")}Échec</button><button class="vbig line">{ICO("cancel")}Annulée</button></div></div>')

D05 = section('D-05', "Fiche d'une commande", "Fiche d'une commande app livreur", frame(fiche_body + fiche_foot),
    note="CDC 8.5.2. Numéro copiable au toucher (animation « Copié »). Frise En route → Livrée (une commande reçue est déjà en route), détails, partenaire joignable (WhatsApp, appel), historique. Boutons d'issue de 56 px, rayon 12 : Livrée (vert plein), Échec (rouge doux), Annulée (contour) ; le livreur ne voit jamais les frais de livraison.")

def sheet(inner):
    return fiche_body + '<div class="vshade"></div><div class="vsheet"><span class="grab"></span>' + inner + '</div>'

D06 = section('D-06', 'Livrée', "Confirmer la livraison app livreur",
    frame(sheet(f'<span class="vic ok">{ICO("check")}</span><h3>Confirmer la livraison ?</h3><p class="c">Kanga Shop · Powerbank × 1 · Jouvence</p>'
                '<div class="vfield">Montant encaissé<div class="vin focus num">13 900<span class="suf">F</span></div></div>'
                f'<button class="vbig">{ICO("check")}Livrée · 13 900 F encaissés</button><button class="vbig line">Retour</button>')),
    note="CDC 8.5.2. Montant pré-rempli, modifiable (paiement partiel) ; envoi immédiat, ou mis en file hors ligne avec l'heure réelle. Fond flouté derrière la feuille.")

D07 = section('D-07', 'Échec', "Marquer en échec app livreur",
    frame(sheet(f'<span class="vic ko">{ICO("x")}</span><h3>Marquer en échec ?</h3><p class="c">Les frais de livraison seront facturés au partenaire.</p>'
                '<div class="vchips"><span class="on">Client injoignable</span><span>Adresse introuvable</span><span>A refusé le colis</span><span>N\'avait pas l\'argent</span><span>Autre</span></div>'
                '<div class="vta">Ce qui s\'est passé (10 caractères minimum)…</div>'
                f'<div class="vcheck"><span class="bx on">{ICO("check")}</span>Le client propose un autre moment</div>'
                f'<button class="vbig ko solid">{ICO("x")}Marquer en échec</button>')),
    note="CDC 8.5.2. Motif obligatoire, texte de 10 caractères minimum ; « Reporter » garde la proposition du client.")

D08 = section('D-08', 'Annulée', "Annuler une commande app livreur",
    frame(sheet(f'<span class="vic nx">{ICO("cancel")}</span><h3>Annuler la commande ?</h3><p class="c">Rien n\'est facturé.</p>'
                '<div class="vchips"><span class="on">Annulée par le client</span><span>Annulée par le partenaire</span><span>Autre</span></div>'
                '<div class="vta">Précisez (facultatif)…</div>'
                f'<button class="vbig ko">{ICO("cancel")}Annuler la commande</button><button class="vbig line">Retour</button>')),
    note="CDC 8.5.2. Le colis reste « chez le livreur » jusqu'à son retour au dépôt (Ma caisse).")

def orders(tab):
    if tab == 'todo':
        lst = (mini('MTJ-1265', 'Kanga Shop', 'Powerbank × 1', 'Jouvence', '13 900 F', 'Avant 15 h', 'warn')
               + mini('MTJ-1266', 'Skine Beauty', 'Écouteurs × 2', 'Bépanda', '25 800 F', 'Avant 16 h', 'nx')
               + mini('MTJ-1268', 'Chez Tantine', 'Poulet DG × 1', 'Akwa', '6 500 F', 'En retard', 'ko')
               + mini('MTJ-1270', 'Mboa Tech', 'Clé USB × 3', 'Ndokoti', '15 000 F', 'Sans heure', 'nx'))
    else:
        lst = ('<div class="vgroup">Aujourd\'hui</div>'
               + mini('MTJ-1254', 'Kanga Shop', 'Powerbank × 1', 'Kotto', '13 900 F', 'Livrée', 'ok')
               + mini('MTJ-1261', 'Skine Beauty', 'Sérum × 1', 'Bépanda', '0 F', 'Échec', 'ko')
               + mini('MTJ-1203', 'Bella Mode', 'Robe wax × 1', 'Bonabéri', '0 F', 'Reportée', 'vio')
               + mini('MTJ-1258', 'Mboa Tech', 'Souris × 1', 'Akwa', '0 F', 'Annulée', 'nx'))
    return frame('<div class="vx"><div class="vbar"><span></span><b>Commandes</b><span></span></div>'
                 f'<div class="vsearch">{ICO("search")}<span class="grow">Numéro, partenaire, lieu, téléphone</span><span class="vrb solid">{ICO("filter")}</span></div>'
                 + ('<div class="vchips scroll"><span class="on">Toutes</span><span>En retard</span><span>Avec heure</span><span>Kanga Shop</span></div>' if tab == 'todo' else '<div class="vchips scroll"><span class="on">Toutes</span><span>Livrées</span><span>Échecs</span><span>Annulées</span></div>')
                 + f'<div class="vseg num"><a{" class=on" if tab=="todo" else ""}>À livrer<span>4</span></a><a{" class=on" if tab=="done" else ""}>Terminées<span>11</span></a></div>'
                 + lst + '</div>' + nav('Commandes'))

FILTRES = ('<div class="state"><span class="cap">Filtre ouvert (bouton rond)</span><div class="vchips" style="--bd:#E4E7EC;--tx2:#4E505C;--ac:#2B44D9;--acs:#EBEEFC">'
           '<span class="on">Partenaire : tous</span><span>Heure : toutes</span><span>Montant : tous</span><span>Plus anciennes d\'abord</span></div></div>')

D09 = section('D-09', 'Commandes · Terminées', "Commandes terminées app livreur", orders('done'),
    note="DESIGN.md § 4.3. Terminées du jour ; au-delà de 30 jours, Historique.")
D14 = section('D-14', 'Commandes · À livrer', "Commandes à livrer app livreur", orders('todo'), states=FILTRES,
    note="Recherche instantanée (numéro, partenaire, lieu, téléphone) et filtres en puces, appliqués sur la copie du téléphone, même hors ligne. Décision du 28/11 : file d'attente, la plus ancienne lancée en haut ; une nouvelle commande s'ajoute en bas avec un son.")

D10 = section('D-10', 'Mon activité', "Mon activité app livreur",
    frame('<div class="vx"><div class="vbar"><span></span><b>Activité</b><span></span></div>'
          '<div class="vperiod"><a class="on">Aujourd\'hui</a><a>Semaine</a><a>Mois</a></div>'
          f'<div class="vhero num"><div class="top"><div><span class="lb">Commission du jour</span><div class="amt">1 800 F</div></div><span class="vchip">{ICO("pkg-ok")}9 livrées</span></div></div>'
          '<div class="vstats num"><div class="ok"><b>90 %</b><span>Réussite</span></div><div class="ko"><b>1</b><span>Échec</span></div><div><b>14</b><span>Reçues</span></div></div>'
          '<div class="vtl num" style="border-radius:22px;padding-bottom:4px">'
          f'<div class="vev"><span class="t">11 h 15</span><i>{ICO("check")}</i><p>MTJ-1254 livrée · 13 900 F encaissés.</p></div>'
          f'<div class="vev"><span class="t">10 h 50</span><i>{ICO("check")}</i><p>Versement de 50 000 F reçu par Sandra.</p></div>'
          f'<div class="vev"><span class="t">10 h 05</span><i>{ICO("check")}</i><p>MTJ-1261 en échec · client injoignable.</p></div>'
          f'<div class="vev"><span class="t">09 h 40</span><i>{ICO("check")}</i><p>4 commandes lancées pour vous.</p></div></div>'
          '</div>' + nav('Activité')),
    note="CDC 8.5.4. Chiffres du livreur seulement ; jamais les frais de livraison.")

D11 = section('D-11', 'Historique (archives)', "Historique archives app livreur",
    frame('<div class="vx nonav"><div class="vbar"><span class="back">' + ICO('chev-l') + '</span><b>Historique</b><span></span></div>'
          f'<div class="vsearch">{ICO("search")}<span class="grow">Numéro, partenaire, lieu</span><span class="vrb solid">{ICO("cal")}</span></div>'
          '<div class="vgroup">Octobre 2026</div>'
          + mini('MTJ-0988', 'Kanga Shop', 'Powerbank × 1', 'Kotto', '13 900 F', 'Livrée', 'ok')
          + mini('MTJ-0975', 'Chez Tantine', 'Poulet DG × 1', 'Akwa', '6 500 F', 'Livrée', 'ok')
          + '<div class="vgroup">Septembre 2026</div>'
          + mini('MTJ-0802', 'Mboa Tech', 'Chargeur × 2', 'Logpom', '0 F', 'Échec', 'ko')
          + '<button class="vbig ghost">Charger le mois précédent</button></div>'),
    note="CDC 8.5.4. Les 30 derniers jours sont sur le téléphone ; les mois précédents se chargent à la demande.")

D12 = section('D-12', 'Hors ligne et alertes', "Hors ligne, commande retirée, conflit app livreur",
    frame('<div class="vx">' + head() +
          f'<div class="vban off">{ICO("wifioff")}<span>Hors ligne. 2 actions seront envoyées au retour du réseau, avec leur heure réelle.</span></div>'
          f'<div class="vban warn">{ICO("return")}<span>MTJ-1266 vous a été retirée par l\'agence. Ne la livrez pas.</span></div>'
          f'<div class="vban err">{ICO("alert")}<span>Conflit : MTJ-1254 avait été réaffectée. La livraison est gardée ; votre agence vérifie.</span></div>'
          f'<div class="vban ok">{ICO("check")}<span>Connexion revenue : 2 actions envoyées.</span></div>'
          + '</div>' + nav('Accueil')),
    note="CDC 11.6. Hors ligne : l'app reste utilisable, les actions partent dans l'ordre au retour du réseau.")

D13 = section('D-13', 'Réglages', "Réglages app livreur",
    frame('<div class="vx">' + head() + '</div><div class="vshade"></div><div class="vsheet"><span class="grab"></span><h3>Réglages</h3>'
          f'<div class="vlist"><div class="vli">{ICO("moon")}<span class="grow">Thème</span><span class="val">Comme le téléphone {ICO("chev-r")}</span></div>'
          f'<div class="vli">{ICO("globe")}<span class="grow">Langue</span><span class="val">Français {ICO("chev-r")}</span></div>'
          f'<div class="vli">{ICO("bell")}<span class="grow">Notifications</span><span class="val">Autorisées</span></div></div>'
          f'<div class="vlist"><div class="vli">{ICO("call")}<span class="grow">Appeler l\'agence</span><span class="val">MTJ Livraison</span></div>'
          f'<div class="vli danger">{ICO("logout")}<span class="grow">Se déconnecter</span></div></div>'
          '<p class="c" style="margin:0;text-align:center;font-size:12px;color:var(--tx3)">Koeda · version 1.4.0</p></div>' + nav('Réglages')),
    note="DESIGN.md § 4.3. « Réglages » ouvre une feuille, pas une page. Thème : clair par défaut, sombre en option, ou celui du téléphone.")

D15 = section('D-15', 'Ma caisse', "Ma caisse app livreur",
    frame('<div class="vx nonav"><div class="vbar"><span class="back">' + ICO('chev-l') + '</span><b>Ma caisse</b><span></span></div>'
          f'<div class="vhero num"><div class="top"><div><span class="lb">À remettre à la caisse</span><div class="amt">48 400 F</div></div><span class="vchip">{ICO("clock")}Aujourd\'hui</span></div></div>'
          '<div class="vdet num"><div class="h">' + ICO('cash') + 'Argent du jour</div><div class="in">'
          '<div class="vkv"><span>Encaissé</span><b>148 400 F</b></div><div class="vkv"><span>Déjà remis</span><b>100 000 F</b></div>'
          '<div class="vkv"><span>Reste à remettre</span><b class="amt" style="color:var(--warn)">48 400 F</b></div></div></div>'
          '<div class="vsec"><b>Versements</b></div>'
          '<div class="vtl num" style="border-radius:22px;padding-bottom:4px">'
          f'<div class="vev"><span class="t">14 h 05</span><i>{ICO("check")}</i><p>50 000 F reçus par Sandra.</p></div>'
          f'<div class="vev"><span class="t">11 h 30</span><i>{ICO("check")}</i><p>50 000 F reçus par Sandra.</p></div></div>'
          '<div class="vsec"><b>Colis à rendre</b></div>'
          + mini('MTJ-1261', 'Skine Beauty', 'Sérum éclat × 1', 'échec', '—', 'À rendre', 'warn')
          + '</div>'),
    note="CDC 8.6. Le livreur voit ce qu'il doit remettre et les colis à rapporter ; les versements arrivent en direct quand la caisse les enregistre.")

new = D00 + D01 + D02 + D03
# D-04 conservé tel quel
start = src.index('<section class="screen" id="D-00"')
d04s = src.index('<section class="screen" id="D-04"')
d05s = src.index('<section class="screen" id="D-05"')
d04 = src[d04s:d05s]
endp = src.index('<section class="screen" id="P-01"')
# commentaire éventuel juste avant P-01
pre = src.rfind('<!--', 0, endp)
endp = pre if pre > src.rfind('</section>', 0, endp) else endp
tail = D05 + D06 + D07 + D08 + D09 + D10 + D11 + D12 + D13 + D14 + D15
src = src[:start] + new + d04 + tail + src[endp:]
MARK = '/* ===== App livreur · refonte'
if MARK in src:
    a = src.index(MARK); b = src.index('</style>', a)
    src = src[:a] + CSS.strip() + '\n' + src[b:]
else:
    src = src.replace('</style>', CSS + '\n</style>', 1)
open(PATH, 'w', encoding='utf-8').write(src)
print('ok', len(src))
