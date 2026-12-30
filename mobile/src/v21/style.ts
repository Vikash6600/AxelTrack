import { manrope } from './font';
export const design = `
@font-face{font-family:Manrope;font-style:normal;font-weight:200 800;font-display:swap;src:url("${manrope}") format("woff2")}

#apx-design .apstage{padding:14px 5px;container-type:inline-size}
#apx-design .ap{
 --paper:light-dark(#e4edf2,#0b151e);--panel:light-dark(#f7fbfc,#182734);--ink:light-dark(#102d39,#ecf7fa);--dim:light-dark(#435e6c,#a5bfcb);--line:light-dark(#24445720,#c9eaff22);--hot:light-dark(#934518,#ffc28d);--green:light-dark(#086151,#74e1c4);--blue:light-dark(#065872,#89e9ff);--soft:light-dark(#d3eaf0,#163d4c);--rad:26px;
 --glaze:light-dark(#faffff85,#182b36a1);--edge:light-dark(#ffffffd9,#d1f6ff38);--shine:light-dark(#ffffff9c,#deffff14);--tint:light-dark(#7cc4d1,#126278);--focus:light-dark(#003f53,#9aeaff);--action:light-dark(#113c4b,#acefff);
 font:500 14px/1.38 Manrope,system-ui,sans-serif;max-width:400px;margin:auto;border:1px solid var(--edge);border-radius:36px;position:relative;isolation:isolate;overflow:hidden;color:var(--ink);box-shadow:0 18px 40px #031e301c,0 2px 6px #07151f1a;
 background:radial-gradient(ellipse 72% 43% at 95% 17%,var(--tint),transparent),radial-gradient(ellipse 76% 29% at 23% 102%,var(--tint),transparent),linear-gradient(158deg,light-dark(#eff9fc,#142a3a),var(--paper) 58%,light-dark(#c7dbe3,#122533))}
#apx-design .ap *{box-sizing:border-box}
#apx-design .ap button,#apx-design .ap input,#apx-design .ap select{font:inherit;color:inherit;min-width:0}
#apx-design .ap button{background:none;border:0;padding:0;display:flex;align-items:center;justify-content:center;gap:7px;transition:transform .17s,background .2s;cursor:var(--cursor-interaction,pointer)}
#apx-design .ap button:active{transform:scale(.97)}
#apx-design .ap button:hover{filter:brightness(.94)}
#apx-design .ap :where(svg:not(.topo)){width:19px;height:19px;flex-shrink:0}
#apx-design .ap header,.ap .row,#apx-design .ap .split{display:flex;align-items:center;gap:10px}
#apx-design .ap header{padding:18px 18px 12px}
#apx-design .ap .split{justify-content:space-between}
#apx-design .ap .grow{flex:1;min-width:0;text-align:left}
#apx-design .ap .brand{font-size:20px;letter-spacing:-.8px;font-weight:800}
#apx-design .ap .brand span{color:var(--blue)}
#apx-design .ap .round{width:42px;height:42px;background:var(--panel);border-radius:15px;border:1px solid var(--line)}
#apx-design .ap .logo{background:linear-gradient(145deg,#19ceeb,#0058b4);border-radius:13px;width:37px;height:37px;display:grid;place-items:center;color:white}
#apx-design .ap .logo svg{width:28px;height:28px}
#apx-design .ap small{display:block;color:var(--dim);font-size:12px;font-weight:400;line-height:1.45}
#apx-design .ap main{padding:0 16px 16px;min-height:635px}
#apx-design .ap h2,#apx-design .ap h3{font:700 18px/1.2 Outfit,system-ui,sans-serif;letter-spacing:-.45px;color:inherit;margin:0}
#apx-design .ap h2{font-size:27px;letter-spacing:-.9px;margin:10px 0 14px}
#apx-design .ap .topo{position:absolute;inset:0 0 auto auto;width:100%;height:385px;z-index:-1;pointer-events:none;mask-image:linear-gradient(to left,#000 20%,transparent 85%)}
#apx-design .ap .terrain{color:light-dark(#26778c,#8ce9ff);opacity:.38;fill:none;stroke:currentColor;stroke-width:.7}
#apx-design .ap .hero{padding:22px 7px 18px;position:relative}
#apx-design .ap .num{font-size:clamp(56px,18cqw,76px);letter-spacing:-.078em;line-height:1.15;font-weight:500}
#apx-design .ap .unit{font-size:18px;font-weight:500;letter-spacing:-.7px;color:var(--dim);margin-left:6px}
#apx-design .ap .eyebrow{font-size:13px;letter-spacing:.01em;font-weight:600;display:flex;align-items:center;gap:7px}
#apx-design .ap .eyebrow svg{width:17px;height:17px}
#apx-design .ap .summary{display:flex;align-items:center;padding:15px 0 4px;gap:19px}
#apx-design .ap .summary div{display:flex;flex-direction:column;gap:2px;font-size:16px;letter-spacing:-.4px;font-weight:700}
#apx-design .ap .summary div+div{border-left:1px solid var(--line);padding-left:19px}
#apx-design .ap .summary small{font-size:12px;letter-spacing:0}
#apx-design .ap .actions{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:16px 0 20px}
#apx-design .ap .actions button,#apx-design .ap .cta{min-height:46px;border-radius:14px;background:var(--panel);font-size:13px;font-weight:600;border:1px solid var(--line)}
#apx-design .ap .actions button:first-child,#apx-design .ap .cta{background:linear-gradient(125deg,#007cae,#0058bd);color:#fff;border:0;box-shadow:0 4px 10px #005caa22}
#apx-design .ap .link{color:var(--blue);font-size:13px;font-weight:600;min-height:40px}
#apx-design .ap .box{background:var(--panel);border:1px solid var(--line);border-radius:var(--rad);padding:0 13px}
#apx-design .ap .item{width:100%;padding:11px 0;text-align:left;gap:10px}
#apx-design .ap .item+.item{border-top:1px solid var(--line)}
#apx-design .ap .item b{font-size:14px;display:block;font-weight:600;margin-bottom:2px}
#apx-design .ap .tile{width:40px;height:40px;flex:none;border-radius:13px;display:grid;place-items:center;background:var(--soft);color:var(--blue)}
#apx-design .ap .badge{font-weight:600;font-size:11px;border-radius:9px;padding:5px 8px;color:var(--tone);background:color-mix(in srgb,var(--tone) 10%,transparent);white-space:nowrap}
#apx-design .ap .alert{background:color-mix(in srgb,var(--hot) 9%,var(--panel));color:var(--hot)}
#apx-design .ap .gap{margin:16px 0 7px}
#apx-design .ap nav{display:grid;grid-template-columns:repeat(4,1fr);background:var(--panel);border-top:1px solid var(--line);padding:9px 9px 12px}
#apx-design .ap nav button{flex-direction:column;gap:3px;font-size:11px;font-weight:500;color:var(--dim);height:52px}
#apx-design .ap nav button[aria-current=page]{background:var(--soft);border-radius:16px;color:var(--blue);font-weight:700}
#apx-design .ap .select,#apx-design .ap input{width:100%;background:var(--panel);padding:12px;border:1px solid var(--line);border-radius:13px;font-size:16px;min-height:46px}
#apx-design .ap label{display:block;font-weight:500;margin:14px 0 6px}
#apx-design .ap .cta{width:100%;margin-top:16px;font-size:15px}
#apx-design .ap .bar{height:7px;background:var(--line);border-radius:9px;overflow:hidden;margin:9px 0 5px}
#apx-design .ap .bar i{height:100%;display:block;border-radius:9px;background:var(--blue)}
#apx-design .ap .inspect{display:grid;grid-template-columns:40% 1fr;align-items:center;gap:10px;padding:15px 0}
#apx-design .ap .axle{position:relative;width:100%;max-width:130px;margin:auto;isolation:isolate;--steel:linear-gradient(90deg,#142532,#8298a1 28%,#455d6a 55%,#122836);--rod:linear-gradient(#8ca5b0,#435d6a 45%,#112536)}
#apx-design .ap .axle .rig{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 3px 2px #001f3329);pointer-events:none}
#apx-design .ap .axle button{position:absolute;width:48%;height:45px;justify-content:flex-start;gap:3px;padding:0 0 0 5%;border-radius:13px;touch-action:manipulation}
#apx-design .ap .axle button.right{right:0;flex-direction:row-reverse;padding:0 5% 0 0}
#apx-design .ap .axle button.left{left:0}
#apx-design .ap .axle button.individual{width:23%;padding:0;justify-content:center}
#apx-design .ap .axle button.individual .tyre{flex-basis:56%}
#apx-design .ap .axle button.left.inner{left:23%}
#apx-design .ap .axle button.right.inner{right:23%}
#apx-design .ap .tyreMode{padding-top:12px;display:flex;align-items:center;justify-content:space-between;gap:6px}
#apx-design .ap .tyreMode>span{font-size:12px;color:var(--dim);font-weight:600}
#apx-design .ap .tray.tyreSwitch{--oil:var(--single);width:55%;min-width:145px;margin:0;padding:4px}
#apx-design .ap .tyreSwitch button{min-height:36px;font-size:13px}
#apx-design .ap .positionChoice{display:flex;gap:5px;margin-top:13px}
#apx-design .ap .positionChoice button{min-height:44px;flex:1;border-radius:12px;font-size:12px;font-weight:700;border:1px solid var(--line)}
#apx-design .ap .positionChoice button[aria-pressed=true]{background:var(--action);color:var(--paper)}
#apx-design .ap .axle .tyre{flex:0 0 28%;height:35px;display:block;position:relative;border-radius:5px;box-shadow:inset 0 1px 1px #b9d3dc66,inset 0 -2px 2px #0009,0 2px 3px #06192742,0 0 0 1px #081a24;background:linear-gradient(90deg,#0c1b27,#3f5261 23%,#1e313d 57%,#0b1922)}
#apx-design .ap .axle .tyre:before{content:"";position:absolute;inset:3px 1px;border-radius:3px;background:linear-gradient(90deg,transparent 24%,#081721 25% 32%,transparent 33% 67%,#081721 68% 75%,transparent 76%),repeating-linear-gradient(155deg,#06162188 0 1px,#8da8b435 1px 2px,transparent 2px 4px)}
#apx-design .ap .axle .tyre:after{content:"";position:absolute;top:5px;bottom:5px;left:0;width:2px;border-radius:2px;background:var(--health);box-shadow:0 0 4px color-mix(in srgb,var(--health) 40%,transparent)}
#apx-design .ap .axle button.right .tyre:after{left:auto;right:0}
#apx-design .ap .axle button[aria-pressed=true] .tyre{background:linear-gradient(90deg,#044761,#178daa 40%,#065678);box-shadow:0 0 0 1px #062d44,0 0 0 2px #d8fbff,0 0 0 3px light-dark(#007595,#63ecff),0 0 12px #1cd5ff82}
#apx-design .ap .axle button[aria-pressed=true] .tyre:after{width:3px}
#apx-design .ap .mini{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:12px 0}
#apx-design .ap .mini>div{padding:13px}
#apx-design .ap .mini strong{font-size:22px;letter-spacing:-.6px}
@container (max-width:365px){#apx-design .ap main{padding:0 10px 12px}#apx-design .ap .actions button{flex-direction:column;gap:2px;min-height:58px}#apx-design .ap .item{gap:6px}#apx-design .ap .box{padding:0 9px}#apx-design .ap .item b{font-size:13px}#apx-design .ap .summary div{font-size:12px}#apx-design .ap .tile{width:33px;height:36px}#apx-design .ap .num{font-size:40px}#apx-design .ap .brand{font-size:18px}#apx-design .ap header{gap:6px;padding:13px 10px}#apx-design .ap .meter{height:143px;padding:14px 11px}#apx-design .ap .mini>div{padding:10px}}
#apx-design .ap h2,#apx-design .ap h3{font-family:inherit;letter-spacing:-.04em}
#apx-design .ap header{padding:21px 21px 6px;gap:12px}
#apx-design .ap .brand{font-weight:800;letter-spacing:-1px;font-size:19px}
#apx-design .ap .brand span{color:inherit;font-weight:500}
#apx-design .ap .logo{background:none;width:32px;color:var(--ink)}
#apx-design .ap .logo svg{width:34px;height:34px}
#apx-design .ap main{padding:0 16px 12px;min-height:590px}
#apx-design .ap .box,#apx-design .ap .round,#apx-design .ap .actions button,#apx-design .ap .select,#apx-design .ap input,#apx-design .ap nav,#apx-design .ap .reminder{
 background:linear-gradient(124deg,var(--shine),transparent 42%) border-box,var(--glaze);
 backdrop-filter:blur(var(--blur,22px)) saturate(155%);-webkit-backdrop-filter:blur(var(--blur,22px)) saturate(155%);
 box-shadow:inset 0 1px 1px var(--edge),inset 0 -1px 1px var(--shine),0 7px 19px #0a2f4010;
 border:1px solid var(--edge)}
#apx-design .ap .round{border-radius:50%;height:44px;width:44px}
#apx-design .ap .actions button,#apx-design .ap .actions button:first-child{border-radius:24px;color:var(--ink);font-size:13px}
#apx-design .ap .actions button:first-child,#apx-design .ap .cta{color:var(--paper);background:var(--action);box-shadow:inset 0 1px 2px #ffffff50,0 6px 14px #08293f16;border:0}
#apx-design .ap .actions{margin:4px 0 12px;gap:8px;grid-template-columns:1fr 1fr}
#apx-design .ap .reminder{width:100%;text-align:left;justify-content:flex-start;padding:13px 14px;border-radius:var(--rad);gap:11px}
#apx-design .ap .reminder b{font-size:13px;letter-spacing:-.2px}
#apx-design .ap .reminder .tile{background:light-dark(#fee6cd,#623f2b);color:var(--hot);border-radius:50%;width:37px;height:37px}
#apx-design .ap .gap{margin:13px 5px 6px}
#apx-design .ap .box{padding:0 15px}
#apx-design .ap .item{padding:13px 0}
#apx-design .ap .item b{letter-spacing:-.25px;font-weight:700}
#apx-design .ap small{font-weight:500}
#apx-design .ap .badge{background:none;padding:3px 0;display:inline-flex;gap:6px;align-items:center;font-size:12px}
#apx-design .ap .badge:before{content:'';width:6px;height:6px;display:block;background:var(--tone);border-radius:50%}
#apx-design .ap .item>.icon svg,#apx-design .ap .reminder>.icon svg{width:15px;height:15px;color:var(--dim)}
#apx-design .ap .item .plate{width:39px;height:35px;display:grid;place-items:center;color:var(--dim);font-size:11px;letter-spacing:-.3px;border:1px solid var(--line);border-radius:10px}
#apx-design .ap nav{margin:0 14px 15px;padding:5px;position:relative;isolation:isolate;border-radius:36px;box-shadow:inset 0 1px 2px var(--edge),0 8px 24px #021f3426}
#apx-design .ap nav button,#apx-design .ap nav button[aria-current=page]{border-radius:28px;position:relative;background:transparent;font-size:11px;height:54px}
#apx-design .ap nav button[aria-current=page]{color:var(--ink);font-weight:800}
#apx-design .ap nav:before{content:"";position:absolute;top:5px;bottom:5px;left:5px;width:calc((100% - 10px)/4);transform:translateX(calc(100% * var(--active)));background:linear-gradient(165deg,var(--edge),transparent),var(--glaze);box-shadow:inset 0 0 0 1px var(--edge),inset 0 -2px 4px var(--shine),0 3px 9px #072d4124;border-radius:32px;transition:transform .18s cubic-bezier(.2,.8,.28,1.12)}
#apx-design .ap .mini>div{padding:14px}
#apx-design .ap .mini strong{font-size:20px;font-weight:600}
#apx-design .ap .select{margin-top:7px}
#apx-design .ap .inspect{padding:21px 0}
#apx-design .ap .inspect .badge{margin:0 0 4px}
#apx-design .ap .link{color:var(--dim);font-size:12px}
#apx-design .ap .link svg{width:14px;height:14px}
#apx-design .ap .actionline{display:flex;gap:8px;align-items:center}
#apx-design .ap .actionline button{flex:1;min-height:44px}
#apx-design .ap .actionline button:last-child{flex:0 0 44px}
#apx-design .ap .cta{border-radius:30px}
@container(max-width:360px){
 #apx-design .ap header{padding:17px 13px 4px;gap:8px}
 #apx-design .ap .logo{width:26px}
 #apx-design .ap main{padding:0 10px 12px}
 #apx-design .ap .box{padding:0 11px}
 #apx-design .ap .mini>div{padding:12px}
 #apx-design .ap .mini strong{font-size:17px}
 #apx-design .ap .actions button{min-height:44px;flex-direction:row;gap:6px}
 #apx-design .ap .summary{gap:12px}
 #apx-design .ap .summary div+div{padding-left:12px}
 #apx-design .ap .summary div{font-size:14px}
 #apx-design .ap .item .plate{display:none}
 #apx-design .ap .item{gap:7px}
 #apx-design .ap .reminder{padding:11px;gap:8px}
 #apx-design .ap .reminder small{font-size:11px}
 #apx-design .ap .brand{font-size:17px}
 #apx-design .ap header small{font-size:10px}
 #apx-design .ap nav{margin:0 9px 10px}
}
#apx-design .ap main{position:relative;min-height:665px;display:flow-root}
#apx-design .ap .hero{padding:17px 5px 13px}
#apx-design .ap .total{align-items:baseline;justify-content:flex-start;gap:5px;line-height:1.1}
#apx-design .ap .total .num{font-weight:500;letter-spacing:-.07em;font-size:clamp(55px,17cqw,70px)}
#apx-design .ap .total .unit{font-size:22px;font-weight:600;color:var(--ink)}
#apx-design .ap .total svg{color:var(--dim);height:16px;width:16px}
#apx-design .ap .summary{display:grid;grid-template-columns:repeat(3,1fr);gap:0;padding:12px 0 0}
#apx-design .ap .summary button{min-height:47px;flex-direction:column;align-items:flex-start;gap:3px;padding:0 0 0 15px;position:relative;border-radius:13px}
#apx-design .ap .summary button:first-child{padding-left:3px}
#apx-design .ap .summary button+button:before{content:"";position:absolute;left:0;height:62%;width:1px;background:var(--line)}
#apx-design .ap .summary button strong{font-size:22px;font-weight:600;line-height:1.05;letter-spacing:-.8px}
#apx-design .ap .summary small{display:flex;align-items:center;gap:5px;color:var(--dim);font-weight:600;white-space:nowrap}
#apx-design .ap .summary small:before{content:"";border-radius:50%;width:6px;height:6px;background:var(--tone)}
#apx-design .ap .summary button:hover{background:var(--glaze)}
#apx-design .ap .fleetTitle{display:flex;justify-content:space-between;align-items:center;margin:20px 5px 12px}
#apx-design .ap .fleetTitle small{font-weight:600}
#apx-design .ap .item .plate{width:42px;border-radius:11px;background:var(--shine)}
#apx-design .ap .lineup .item{padding:12px 0}
#apx-design .ap .tray{position:relative;isolation:isolate;background:var(--glaze);border-radius:28px;padding:5px;display:flex;border:1px solid var(--edge);margin:16px 0;backdrop-filter:blur(var(--blur))}
#apx-design .ap .tray button{width:50%;min-height:41px;font-weight:600;font-size:13px;color:var(--dim)}
#apx-design .ap .tray button[aria-pressed=true]{color:var(--ink)}
#apx-design .ap .tray:before{content:"";position:absolute;z-index:-1;left:5px;top:5px;bottom:5px;width:calc(50% - 5px);border-radius:24px;transform:translateX(calc(100% * var(--oil)));background:linear-gradient(145deg,var(--edge),var(--glaze));box-shadow:inset 0 0 0 1px var(--edge),0 3px 9px #031d3721;transition:transform .18s cubic-bezier(.21,.91,.29,1.09)}
#apx-design .ap .glassStage{position:absolute;inset:0;z-index:-1;transition:opacity .14s ease}
#apx-design .ap .glassStage[data-away="true"]{opacity:.24;transform:scale(1.08) translate(5%,2%)}
#apx-design .ap .topo circle:first-child{transform-box:fill-box;transform-origin:center;animation:apPing 4.6s ease-in-out infinite}
#apx-design .ap nav{z-index:3}
#apx-design .ap nav button{transition:color .3s ease,transform .18s ease}
#apx-design .ap button:active{transform:scale(.959);transition-duration:.1s}
#apx-design .ap .reminder,#apx-design .ap .round,#apx-design .ap nav{background:radial-gradient(170px 90px at var(--px,15%) 0%,var(--shine),transparent),var(--glaze)}
#apx-design .ap .routeList .item{min-height:69px}
@keyframes apPing{0%,100%{transform:scale(.95);opacity:.11}50%{transform:scale(1.15);opacity:.18}}
@container(max-width:350px){#apx-design .ap .summary button{padding-left:10px}#apx-design .ap .summary small{font-size:11px}#apx-design .ap .total .unit{font-size:19px}}
@media(prefers-reduced-motion:reduce){#apx-design .ap *,#apx-design .ap *:before{transition:none!important;animation:none!important}}
#apx-design .ap .actions .cta{margin:0}
#apx-design .ap .tripInfo{padding:14px;margin-top:12px;line-height:1.5}
#apx-design .ap .reading{padding:13px 0}
#apx-design .ap .reading+.reading{border-top:1px solid var(--line)}
#apx-design .ap .session{text-align:center;margin:12px 0}
#apx-design .ap .cancel{width:100%;min-height:44px}
#apx-design .ap .round{min-width:44px;min-height:44px}

body:has(#apx-design){margin:0}
#apx-design .ap :is(.hero,.inspect,.tray,.mini,.box) { text-align:left }
#apx-design .ap .inspect button h3{text-align:left}
#apx-design .ap [role=alert]{color:var(--hot)}
#apx-design .ap .lead .logo{display:grid;place-items:center}
#apx-design .ap .oilReading{display:block;width:100%;padding:16px 0;text-align:left}
#apx-design .ap input{box-sizing:border-box}
#apx-design .ap .bar i{animation-delay:0ms}
#apx-design{min-height:100dvh;background-color:light-dark(#edf3f6,#09141d);background-image:radial-gradient(light-dark(#c2d1d9,#203644) .8px,transparent 1px);background-size:18px 18px;padding:10px 5px}
#apx-design .ap .icon{display:contents}
#apx-design .ap .clickable{cursor:pointer}
#apx-design .ap .clickable:focus-visible{outline:2px solid var(--focus);outline-offset:3px}
#apx-design .ap .empty{padding:16px 0}
#apx-design{box-sizing:border-box;width:100%;height:100dvh;min-height:0;overflow-y:auto;overflow-x:hidden;flex-shrink:0}
#apx-design .ap{box-sizing:content-box}
#apx-design .ap .tripInfo small{overflow-wrap:anywhere}
#apx-design .ap .bar i{transform-origin:left;animation:apBar .18s cubic-bezier(.21,.8,.21,1) backwards}
@keyframes apBar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
#apx-design .ap .grow,#apx-design .ap .mini strong{overflow-wrap:anywhere}
#apx-design .ap button:disabled{opacity:.55;cursor:default}
#apx-design .ap .sync{width:100%;min-height:32px}

/* Expo owns the viewport. Only the content between the header and tabs scrolls. */
#apx-design[data-fullscreen] {
  position:absolute;
  inset:0;
  height:100%;
  width:100%;
  padding:0;
  background:none;
  overflow:clip;
  -webkit-tap-highlight-color:transparent;
}
#apx-design[data-fullscreen] .apstage {
  container-type:size;
  padding:0;
  height:100%;
}
#apx-design[data-fullscreen] .ap {
  overflow:clip;
  display:flex;
  flex-direction:column;
  box-sizing:border-box;
  width:100%;
  height:100%;
  max-width:none;
  margin:0;
  border:none;
  border-radius:0;
  box-shadow:none;
}
#apx-design[data-fullscreen] .ap header,
#apx-design[data-fullscreen] .ap nav {
  flex:none;
}
#apx-design[data-fullscreen] .ap main {
  flex:1 1 0%;
  min-height:0;
  overflow-y:auto;
  overflow-x:hidden;
  overscroll-behavior-y:contain;
  scrollbar-width:none;
  scroll-padding-block:12px;
}
#apx-design[data-fullscreen] .ap main::-webkit-scrollbar { display:none }
#apx-design[data-fullscreen] .ap .glassStage[data-away="true"] .topo circle { animation:none }
#apx-design[data-fullscreen] .ap .box,
#apx-design[data-fullscreen] .ap .tray,
#apx-design[data-fullscreen] .ap .select {
  backdrop-filter:none;
  -webkit-backdrop-filter:none;
  background-color:color-mix(in srgb,var(--panel) 78%,transparent);
}
/* Keep the main action visible on typical phone heights. */
@container (max-height:930px) {
  #apx-design[data-fullscreen] .ap header { padding-top:12px }
  #apx-design[data-fullscreen] .ap main:has(.tray) h2 { margin:5px 0 7px }
  #apx-design[data-fullscreen] .ap main>.select { margin-top:3px }
  #apx-design[data-fullscreen] .ap main>.tray { margin:9px 0 }
  #apx-design[data-fullscreen] .ap .tyreMode { padding-top:8px }
  #apx-design[data-fullscreen] .ap .inspect { padding:9px 0 }
  #apx-design[data-fullscreen] .ap main:has(.tray) .mini { margin:8px 0 }
  #apx-design[data-fullscreen] .ap main:has(.tray) .mini>div { padding:9px 12px }
  #apx-design[data-fullscreen] .ap .mini+.cta { margin-top:0 }
  #apx-design[data-fullscreen] .ap nav { margin-bottom:9px }
}
@media(max-height:740px) {
  #apx-design[data-fullscreen] .ap header { padding-top:10px }
  #apx-design[data-fullscreen] .ap nav { margin-bottom:6px }
}
`;
