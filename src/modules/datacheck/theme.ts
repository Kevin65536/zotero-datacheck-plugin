export const styles = `
:host{--bg:#f3f6fa;--paper:#fff;--ink:#172941;--muted:#536780;--line:#dbe4ef;--blue:#195fca;--pale:#e7f1ff;--mint:#007a66;--good:#daf5ed;--warn:#985306;--amber:#fff0d4;--shade:#e9eff6;color-scheme:light dark;}
@media(prefers-color-scheme:dark){:host{--bg:#161c25;--paper:#1f2835;--ink:#e9f0fb;--muted:#abc0d9;--line:#34435a;--blue:#89bcff;--pale:#243f63;--mint:#70debe;--good:#163f3b;--warn:#ffc575;--amber:#49341c;--shade:#293648}}
*{box-sizing:border-box} .app{height:100%;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);font:13px/1.55 "Segoe UI","Microsoft YaHei UI",sans-serif;font-variant-numeric:tabular-nums;border-left:1px solid var(--line);box-shadow:-5px 0 18px #1329440b;overflow:hidden}
header,nav,footer,.row,.actions,.line,.tools{display:flex;align-items:center;gap:7px}
header{padding:15px 15px 10px;gap:10px}header b{font-size:17px;letter-spacing:-.4px}
header,nav,.actions,footer{background:var(--paper);flex-shrink:0}
button,select,input{font:inherit;color:inherit;min-width:0}button,select{background:var(--paper);border:1px solid var(--line);padding:6px 10px;border-radius:7px;cursor:pointer;white-space:nowrap}
button:hover,button.active{border-color:var(--blue);color:var(--blue);background:var(--pale)}button:disabled{opacity:.45;cursor:default}
button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--blue)}
.icon,nav button{background:none;border-color:transparent;font-weight:600;color:var(--muted)}.icon{font-size:17px;line-height:20px;padding:3px 7px}
.grow{flex:1;min-width:0}.end{margin-left:auto}.sub,small,.micro{color:var(--muted);font-size:12px}.micro{font-size:11px;letter-spacing:.4px}
.actions{padding:4px 15px 12px;flex-wrap:wrap}.actions button{flex:1;padding:6px}.actions button.primary,.primary{background:#175fc9;color:white;border-color:#175fc9;font-weight:600}
nav{padding:0 15px;border-bottom:1px solid var(--line);gap:12px}nav button{padding:9px 5px;border:0;border-bottom:3px solid transparent;border-radius:0}nav button.active{background:none}
main{overflow:auto;flex:1;min-height:0;scrollbar-width:thin;padding:14px;overscroll-behavior:contain}
footer{font-size:12px;color:var(--muted);border-top:1px solid var(--line);padding:9px 14px;flex-wrap:wrap}footer button{padding:4px 9px}
h3,h4,p{margin:0}h3{font-size:15px;line-height:1.45}h4{font-size:13px}p{margin-top:5px;overflow-wrap:anywhere}
.card,.tile{display:block;background:var(--paper);border:1px solid var(--line);border-radius:11px;padding:13px;margin-bottom:10px;overflow:hidden}
.tile{width:100%;text-align:left;white-space:normal}.tile:hover{background:var(--paper);color:var(--ink);box-shadow:0 3px 10px #192a4010}
.card:last-child,.tile:last-child{margin-bottom:0}.line{justify-content:space-between;margin-bottom:9px;flex-wrap:wrap}.ticket{font-size:11px;border-radius:5px;padding:2px 6px;background:var(--pale);color:var(--blue);white-space:nowrap;font-weight:600}
.good{background:var(--good);color:var(--mint)}.warn{background:var(--amber);color:var(--warn)}
.title{font-size:14px;font-weight:650;display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}.stat{background:var(--paper);border-radius:10px;padding:11px;border:1px solid var(--line)}.stat b{display:block;font-size:24px;line-height:1.2;margin-top:3px;letter-spacing:-.6px}
.rail{display:flex;gap:3px;height:30px;align-items:end;margin:12px 0 4px}.rail button{flex:1;border:0;padding:0;height:100%;background:var(--shade);border-radius:3px;position:relative}.rail button i{position:absolute;bottom:0;left:0;right:0;background:var(--blue);border-radius:3px}.rail button:hover{outline:1px solid var(--blue)}
.track{height:6px;overflow:hidden;border-radius:6px;background:var(--shade);margin-top:8px}.track i{height:100%;display:block;background:var(--mint);border-radius:6px}
.tools{flex-wrap:wrap;margin:9px 0}.tools button,.tools select{font-size:12px;padding:4px 7px}
.sheet{overflow:auto;max-height:43vh;min-height:60px;border:1px solid var(--line);border-radius:8px;background:var(--paper)}
table{border-collapse:separate;border-spacing:0;white-space:nowrap;min-width:100%;font-size:12px}th,td{padding:0;border-right:1px solid var(--line);border-bottom:1px solid var(--line);font-weight:400}th{position:sticky;left:0;background:var(--shade);padding:3px 7px;z-index:1;color:var(--muted)}
thead th{top:0;z-index:2;font-weight:600}thead th:first-child{z-index:3}td input{width:100%;min-width:74px;padding:7px 8px;background:none;border:none;outline-offset:-2px}
td.focus{box-shadow:inset 0 0 0 2px var(--blue);background:var(--pale)}td.head{background:var(--shade);font-weight:650}
.empty{padding:28px 14px;text-align:center}.empty p{color:var(--muted);line-height:1.8;margin:8px 0 15px}
details{margin-top:8px;overflow-wrap:anywhere}summary{cursor:pointer;color:var(--blue)}
.chart{display:block;width:100%;max-height:220px;margin:7px 0}.chart text{font:11px "Segoe UI",sans-serif;fill:var(--muted)}
.msg{padding:8px 14px;color:var(--blue);background:var(--pale);font-size:12px;overflow-wrap:anywhere}
.bar{display:flex;gap:9px;align-items:center;font-size:12px;margin:6px 0}.bar label{width:36%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bar .track{margin:0;flex:1;height:9px}.bar b{font-weight:500}
`;
