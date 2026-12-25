G='<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbbf24"/><stop offset="1" stop-color="#f97316"/></linearGradient></defs>'
tile='<rect width="120" height="120" rx="28" fill="#151722"/>'
marks={
'1-open-box': tile+'<path d="M24 56h72v36a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8z" fill="url(#g)"/><path d="M24 56 12 42l34-6 14 20zM96 56l12-14-34-6-14 20z" fill="#fbbf24"/><path d="M50 13v30l26-15z" fill="#22c55e" stroke="#22c55e" stroke-width="6" stroke-linejoin="round"/>',
'2-cube': tile+'<path d="M60 14 102 37 60 60 18 37z" fill="#fbbf24"/><path d="M18 37 60 60v46L18 83z" fill="#f97316"/><path d="M102 37 60 60v46l42-23z" fill="#22c55e"/><ellipse cx="60" cy="37" rx="9" ry="5" fill="#151722"/><g fill="#151722"><circle cx="31" cy="58" r="5"/><circle cx="47" cy="85" r="5"/><path d="M72 66v26l19-23z"/></g>',
'3-clock-play': tile+'<rect x="16" y="16" width="88" height="88" rx="24" fill="url(#g)"/><circle cx="60" cy="60" r="31" fill="#151722"/><path d="M52 45v30l24-15z" fill="#fbbf24" stroke="#fbbf24" stroke-width="5" stroke-linejoin="round"/><g stroke="#151722" stroke-width="6" stroke-linecap="round"><path d="M60 22v4M98 60h-4M60 98v-4M22 60h4"/></g>',
'4-gamepad': tile+'<path d="M36 36h48c16 0 26 15 26 34 0 12-6 19-14 19-9 0-13-13-22-13H46c-9 0-13 13-22 13-8 0-14-7-14-19 0-19 10-34 26-34z" fill="url(#g)"/><g stroke="#151722" stroke-width="7" stroke-linecap="round"><path d="M35 49v18M26 58h18"/></g><circle cx="80" cy="52" r="6" fill="#151722"/><circle cx="92" cy="64" r="6" fill="#151722"/>',
}
for n,m in marks.items():
    open(n+'.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">{G}{m}</svg>\n')
def img(n,s): return f'<img src="data:image/svg+xml;utf8,{open(n+".svg").read().replace(chr(34),chr(39)).replace("#","%23")}" width="{s}" height="{s}">'
rows=''.join(f'<div class="r"><b>{i+1}</b>{img(n,150)}<div><div class="w">TimePass<span> Box</span></div><div class="s">टाइमपास बॉक्स</div></div>{img(n,48)}{img(n,32)}{img(n,16)}</div>' for i,n in enumerate(marks))
open('preview.html','w').write('<meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;800&display=swap" rel="stylesheet"><style>body{margin:0;padding:20px;background:#0c0d14;color:#f8fafc;font-family:"Baloo 2",sans-serif}.r{display:flex;align-items:center;gap:28px;margin:14px 0;padding:14px 22px;border:1px solid #ffffff18;border-radius:18px}b{font-size:30px;color:#9aa4b8;width:20px}.w{font-size:56px;font-weight:800;line-height:1;width:370px}.w span{color:#fbbf24}.s{font-size:22px;color:#9aa4b8}</style>'+rows)
