export const styles = `
:host{--bg:#f3f6fa;--paper:#fff;--ink:#172941;--muted:#536780;--line:#dbe4ef;--blue:#195fca;--pale:#e7f1ff;--mint:#007a66;--good:#daf5ed;--warn:#985306;--amber:#fff0d4;--shade:#e9eff6;color-scheme:light dark;}
@media(prefers-color-scheme:dark){:host{--bg:#161c25;--paper:#1f2835;--ink:#e9f0fb;--muted:#abc0d9;--line:#34435a;--blue:#89bcff;--pale:#243f63;--mint:#70debe;--good:#163f3b;--warn:#ffc575;--amber:#49341c;--shade:#293648}}
*{box-sizing:border-box} .app{height:100%;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);font:13px/1.55 "Segoe UI","Microsoft YaHei UI",sans-serif;font-variant-numeric:tabular-nums;border-left:1px solid var(--line);box-shadow:-5px 0 18px #1329440b;overflow:hidden}
header,nav,footer,.row,.actions,.line,.tools{display:flex;align-items:center;gap:7px}
header{padding:12px 12px 10px;gap:7px;flex-wrap:wrap}
.check-option{display:flex;gap:9px;align-items:center;padding:7px 5px;border-radius:5px;cursor:pointer}
.check-option:hover{background:var(--pale)}
.check-option input{accent-color:var(--blue);width:16px;height:16px;margin:0;flex-shrink:0}
.check-option small{margin-left:auto}
.check-actions{justify-content:flex-end;flex-wrap:wrap}
.check-options .line{margin-bottom:4px}
.check-options .sub{margin:0 0 7px}header b{font-size:17px;letter-spacing:-.4px}
header,nav,.actions,footer{background:var(--paper);flex-shrink:0}
button,select,input{font:inherit;color:inherit;min-width:0}button,select{background:var(--paper);border:1px solid var(--line);padding:6px 10px;border-radius:7px;cursor:pointer;white-space:nowrap}
button:hover,button.active{border-color:var(--blue);color:var(--blue);background:var(--pale)}button:disabled{opacity:.45;cursor:default}
button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--blue)}
.icon,nav button{background:none;border-color:transparent;font-weight:600;color:var(--muted)}.icon{font-size:17px;line-height:20px;padding:3px 7px}
.grow{flex:1;min-width:0}.end{margin-left:auto}.sub,small,.micro{color:var(--muted);font-size:12px}.micro{font-size:11px;letter-spacing:.4px}
.actions{padding:4px 15px 12px;flex-wrap:wrap}.actions button{flex:1;padding:6px}.actions button.primary,.primary{background:#175fc9;color:white;border-color:#175fc9;font-weight:600}
nav{padding:0 12px;overflow-x:auto;border-bottom:1px solid var(--line);gap:12px}nav button{padding:9px 5px;border:0;border-bottom:3px solid transparent;border-radius:0}nav button.active{background:none}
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
.point,.axis{display:grid;grid-template-columns:minmax(60px,31%) 1fr 62px;gap:5px;width:100%;font-size:12px;align-items:center}
.point{border:none;text-align:left;padding:5px 0;border-radius:5px}.point:nth-child(2n){background:var(--bg)}.point:hover{background:var(--pale)}
.point label{overflow:hidden;text-overflow:ellipsis;cursor:pointer}.point span{position:relative;height:2px;background:var(--line)}
.point i,.point b{position:absolute;top:50%;transform:translateY(-50%);height:3px;background:var(--mint)}
.point i{border-radius:3px}.point b{width:9px;height:9px;transform:translate(-50%,-50%);border-radius:100%;background:var(--blue);outline:1px solid var(--paper)}
.point strong{text-align:right;font-weight:600;overflow:hidden;text-overflow:ellipsis}
.axis{display:flex;justify-content:space-between;margin-left:32%;width:calc(68% - 68px);color:var(--muted);font-size:11px}
.matrix{overflow:auto;max-height:280px}.mrow{display:flex;gap:3px;margin-bottom:3px;text-align:center;font-size:11px;align-items:center;color:var(--muted)}
.mrow span{min-width:24px}.mrow button,.mrow label{min-width:23px;flex:1;height:17px;border:0;border-radius:3px;padding:0}.mrow button:hover{outline:1px solid var(--blue)}
.signal{margin-top:12px;padding-top:11px;border-top:1px solid var(--line)}.signal b{color:var(--warn)}
.ref{font-size:12px;padding:3px 8px;border-color:transparent;color:var(--blue);background:var(--pale)}
@media(max-width:900px){nav{gap:4px}nav button{padding:7px 4px}footer{gap:4px}footer button{padding:4px 5px}}
.chooser{display:flex;align-items:center;gap:8px;justify-content:space-between}
.chooser span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.chooser svg{flex:none}
.chooser[aria-expanded=true]{color:var(--blue);border-color:var(--blue)}.chooser[aria-expanded=true] svg{transform:rotate(180deg)}
#jump{flex:1}#metric{max-width:65%}#heads{min-width:52px}
.choices{position:fixed;z-index:80;overflow:auto;background:var(--paper);border:1px solid var(--line);border-radius:9px;padding:4px;box-shadow:0 8px 24px #00133340;scrollbar-width:thin;overscroll-behavior:contain}
.choices[hidden]{display:none}.choices button{display:block;text-align:left;width:100%;border:0;padding:7px 9px;overflow:hidden;text-overflow:ellipsis}
.choices button[aria-selected=true],.choices button:focus{color:var(--blue);background:var(--pale);outline-offset:-2px}
.risks{--hot:#b1263c;--pink:#ffebee}
@media(prefers-color-scheme:dark){.risks{--hot:#ff9aaa;--pink:#472733}}
.levels{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:9px}.levels div{border-radius:7px;padding:7px 8px;font-size:12px}
.levels strong{display:block;font-size:22px;line-height:1.2}.levels .level0{background:var(--pink);color:var(--hot)}.levels .level1{background:var(--amber);color:var(--warn)}.levels .level2{background:var(--pale);color:var(--blue)}
.finding{padding:2px 0 2px 10px;margin:12px 0 2px;border-left:3px solid var(--blue)}
.finding.level0{border-color:var(--hot)}.finding.level1{border-color:var(--warn)}
.finding b{font-size:13px;overflow-wrap:anywhere}.finding p{font-size:12px;line-height:1.6}.finding .tools{margin:5px 0 0}.finding .row .ref{max-width:54%;overflow:hidden;text-overflow:ellipsis}
`;
