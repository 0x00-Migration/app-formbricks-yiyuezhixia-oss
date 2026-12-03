(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,306481,e=>{"use strict";var t=e.i(618566),r=e.i(271645),i=e.i(70600);e.s(["FormbricksProvider",0,({workspaceId:e,appUrl:a,userId:o,userEmail:s,userName:n})=>{let l=(0,t.usePathname)();return(0,r.useEffect)(()=>{e&&(async()=>{if(await i.f.setup({workspaceId:e,appUrl:a}),o){await i.f.setUserId(o);let e={};s&&(e.email=s),n&&(e.name=n),Object.keys(e).length>0&&await i.f.setAttributes(e)}})().catch(e=>{console.error("Formbricks setup failed:",e)})},[e,a,o,s,n]),(0,r.useEffect)(()=>{e&&i.f.registerRouteChange().catch(e=>{console.error("Formbricks route change failed:",e)})},[e,l]),null}])},899208,e=>{"use strict";var t=e.i(618566),r=e.i(271645);let i=/^\/organizations\/[^/]+\/(workspaces\/new|landing)(\/|$)/,a="plain-chat-script",o="#00C4B8",s=(e,t,r,i)=>{if(e)return{email:e,emailHash:t??void 0,fullName:r??void 0,shortName:r?.split(" ")[0]??void 0,externalId:i??void 0}};e.s(["PlainChat",0,({appId:e,userEmail:n,userName:l,userId:c,emailHash:d,activeCustomerLabelTypeId:u})=>{let f,p=(f=(0,t.usePathname)(),i.test(f)),m=(0,r.useRef)({appId:e});return(0,r.useEffect)(()=>{m.current={appId:e,theme:"auto",hideLauncher:p,style:{brandColor:o,launcherBackgroundColor:o,launcherIconColor:"#FFFFFF"},customerDetails:s(n,d,l,c),threadDetails:u?{labelTypeIds:[u]}:void 0}}),(0,r.useEffect)(()=>{if(!document.getElementById(a)){let e=document.createElement("script");e.src="https://chat.cdn-plain.com/index.js",e.id=a,e.async=!0,e.onload=()=>{let e=globalThis.Plain??null;e&&!e.isInitialized()&&e.init(m.current)},document.head.appendChild(e)}return()=>{(globalThis.Plain??null)?.close()}},[]),(0,r.useEffect)(()=>{let e=globalThis.Plain??null;if(!e?.isInitialized())return;let t=s(n,d,l,c);t&&e.setCustomerDetails(t)},[n,d,l,c]),(0,r.useEffect)(()=>{let e=globalThis.Plain??null;e?.isInitialized()&&e.update({threadDetails:u?{labelTypeIds:[u]}:void 0})},[u]),(0,r.useEffect)(()=>{let e=globalThis.Plain??null;e?.isInitialized()&&e.update({hideLauncher:p})},[p]),null}],899208)},263932,e=>{"use strict";var t=e.i(604570),r=e.i(271645),i=e.i(62178);e.s(["PostHogIdentify",0,({posthogKey:e,userId:a,email:o,name:s})=>{let n=(0,r.useRef)(null);return(0,r.useEffect)(()=>{t.f.__loaded||t.f.init(e,{api_host:"/ingest",ui_host:"https://eu.i.posthog.com",defaults:"2026-01-30",capture_exceptions:!0,debug:i.N,session_recording:{blockSelector:"iframe[src*='cdn-plain']"}}),n.current&&n.current!==a&&t.f.reset(),t.f.identify(a,{email:o,name:s}),n.current=a},[e,a,o,s]),null}])},62178,e=>{"use strict";e.i(247167);e.s(["N",0,!1,"z",0,!0])},345021,e=>{"use strict";e.s(["O",0,"formbricks-environment-id","s",0,"formbricks-logged-in-with","G",0,"formbricks-surveys-filters","p",0,"formbricks-workflows-filters","a",0,"formbricks-workspace-id"])},52633,e=>{"use strict";var t=e.i(695881),r=e.i(345021),i=e.i(95187);let a=(0,i.createServerReference)("701281ccbaef11c3fdd140b240c7d9b4318b797702",i.callServer,void 0,i.findSourceMapURL,"logSignOutAction");var o=e.i(22571);e.s(["f",0,e=>({signOut:async i=>{if(e?.id)try{await a(e.id,e.email??"",{reason:i?.reason||"user_initiated",redirectUrl:i?.redirectUrl||i?.callbackUrl,organizationId:i?.organizationId})}catch(e){t.f.error(e instanceof Error?e:Error(String(e)),"Failed to log signOut event")}i?.clearWorkspaceId&&(localStorage.removeItem(r.a),localStorage.removeItem(r.O));let s=i?.callbackUrl??"/auth/login";try{let{error:e}=await o.f.signOut();e&&t.f.error(Error(e.message??"signOut returned an error"),"Better Auth signOut failed")}catch(e){t.f.error(e instanceof Error?e:Error(String(e)),"Better Auth signOut failed")}if(i?.redirect===!1)return{url:s};globalThis.location.href=s}})],52633)},626409,e=>{"use strict";var t=e.i(843476),r=e.i(418094),i=e.i(225913),a=e.i(531278),o=e.i(271645),s=e.i(793432);let n=(0,i.f)("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",{variants:{variant:{default:"bg-primary text-primary-foreground enabled:hover:bg-primary/80",destructive:"bg-destructive text-destructive-foreground enabled:hover:bg-destructive/80",outline:"border border-input bg-background enabled:hover:bg-accent enabled:hover:text-accent-foreground",secondary:"bg-secondary text-secondary-foreground enabled:hover:bg-secondary/30 border border-primary/5 hover:border-primary/20",ghost:"enabled:hover:bg-accent enabled:hover:text-accent-foreground text-primary",link:"text-primary underline-offset-4 enabled:hover:underline"},size:{default:"h-9 px-4 py-2",sm:"h-8 rounded-md px-3 text-xs",lg:"h-10 rounded-md px-8",icon:"h-9 w-9",tall:"h-10 rounded-md px-3 text-xs"},loading:{true:"relative cursor-not-allowed opacity-50"}},defaultVariants:{variant:"default",size:"default",loading:!1}}),l=o.forwardRef(({className:e,variant:i,size:o,loading:l,asChild:c=!1,disabled:d,children:u,...f},p)=>{let m=c?r.f:"button";return(0,t.jsx)(m,{className:(0,s.f)(n({variant:i,size:o,loading:l,className:e})),ref:p,...f,disabled:l||d,children:l?(0,t.jsxs)(t.Fragment,{children:[(0,t.jsx)(a.f,{className:"absolute inset-0 m-auto animate-spin"}),(0,t.jsx)("span",{className:"invisible inline-flex items-center gap-2",children:u})]}):u})});l.displayName="Button",e.s(["f",0,l])},60596,e=>{"use strict";var t=e.i(271645),r=e.i(52633);e.s(["ClientLogout",0,()=>{let{signOut:e}=(0,r.f)();return(0,t.useEffect)(()=>{e({reason:"forced_logout",redirectUrl:"/auth/login",redirect:!1,callbackUrl:"/auth/login",clearWorkspaceId:!0})}),null}])},206837,e=>{"use strict";var t=e.i(843476),r=e.i(634831),i=e.i(252784),a=e.i(848226);e.i(785269);var o=e.i(322831),s=e.i(626409);e.s(["NoMobileOverlay",0,()=>{let{t:e}=(0,o.f)();return(0,t.jsxs)("div",{className:"fixed inset-0 z-9999 sm:hidden",children:[(0,t.jsx)("div",{className:"absolute inset-0 bg-slate-50"}),(0,t.jsxs)("div",{className:"relative mx-auto flex h-full max-w-xl flex-col items-center justify-center py-16 text-center",children:[(0,t.jsxs)("div",{className:"relative size-16",children:[(0,t.jsx)(a.f,{className:"text-muted-foreground size-16"}),(0,t.jsx)(i.f,{className:"text-muted-foreground absolute top-1/3 left-1/2 size-5 -translate-x-1/2 -translate-y-1/3"})]}),(0,t.jsx)("h1",{className:"mt-2 text-2xl font-bold text-zinc-900 dark:text-white",children:e("common.mobile_overlay_title")}),(0,t.jsx)("p",{className:"mt-2 text-base text-zinc-600 dark:text-zinc-400",children:e("common.mobile_overlay_app_works_best_on_desktop")}),(0,t.jsx)("p",{className:"mt-2 text-base text-zinc-600 dark:text-zinc-400",children:e("common.mobile_overlay_surveys_look_good")}),(0,t.jsx)(s.f,{variant:"default",asChild:!0,className:"mt-8",children:(0,t.jsxs)("a",{href:"https://formbricks.com/docs/surveys/overview",children:[e("common.learn_more"),(0,t.jsx)(r.f,{})]})})]})]})}])},797621,e=>{"use strict";var t=e.i(843476),r=e.i(705766);let i={maxWidth:"32rem"};e.s(["ToasterClient",0,()=>(0,t.jsx)(r.Toaster,{toastOptions:{style:i,success:{className:"formbricks__toast__success"},error:{className:"formbricks__toast__error whitespace-pre-line",style:i}}})])},793432,e=>{"use strict";var t=e.i(207670),r=e.i(919056);e.s(["f",0,function(...e){return(0,r.f)((0,t.q)(e))}])},418094,e=>{"use strict";let t,r,i;var a=e.i(271645),o=e.i(820783),s=e.i(843476),n=Symbol.for("react.lazy"),l=a[" use ".trim().toString()];function c(e){var t;return null!=e&&"object"==typeof e&&"$$typeof"in e&&e.$$typeof===n&&"_payload"in e&&"object"==typeof(t=e._payload)&&null!==t&&"then"in t}var d=((i=a.forwardRef((e,t)=>{let{children:r,...i}=e;if(c(r)&&"function"==typeof l&&(r=l(r._payload)),a.isValidElement(r)){var s;let e,n,l=(s=r,(n=(e=Object.getOwnPropertyDescriptor(s.props,"ref")?.get)&&"isReactWarning"in e&&e.isReactWarning)?s.ref:(n=(e=Object.getOwnPropertyDescriptor(s,"ref")?.get)&&"isReactWarning"in e&&e.isReactWarning)?s.props.ref:s.props.ref||s.ref),c=function(e,t){let r={...t};for(let i in t){let a=e[i],o=t[i];/^on[A-Z]/.test(i)?a&&o?r[i]=(...e)=>{let t=o(...e);return a(...e),t}:a&&(r[i]=a):"style"===i?r[i]={...a,...o}:"className"===i&&(r[i]=[a,o].filter(Boolean).join(" "))}return{...e,...r}}(i,r.props);return r.type!==a.Fragment&&(c.ref=t?(0,o.Q)(t,l):l),a.cloneElement(r,c)}return a.Children.count(r)>1?a.Children.only(null):null})).displayName="Slot.SlotClone",t=i,(r=a.forwardRef((e,r)=>{let{children:i,...o}=e;c(i)&&"function"==typeof l&&(i=l(i._payload));let n=a.Children.toArray(i),d=n.find(f);if(d){let e=d.props.children,i=n.map(t=>t!==d?t:a.Children.count(e)>1?a.Children.only(null):a.isValidElement(e)?e.props.children:null);return(0,s.jsx)(t,{...o,ref:r,children:a.isValidElement(e)?a.cloneElement(e,void 0,i):null})}return(0,s.jsx)(t,{...o,ref:r,children:i})})).displayName="Slot.Slot",r),u=Symbol("radix.slottable");function f(e){return a.isValidElement(e)&&"function"==typeof e.type&&"__radixId"in e.type&&e.type.__radixId===u}e.s(["f",0,d])},70600,e=>{"use strict";var t=null,r=!1,i=[],a=async e=>{if(globalThis.formbricks)return{ok:!0,data:void 0};let t=`${e}/js/formbricks.umd.cjs`,r=document.querySelector(`script[src="${t}"]`);r&&r.remove();let i=document.createElement("script");i.type="text/javascript",i.src=t,i.async=!0;let a=new Promise(e=>{let t=setTimeout(()=>{e({ok:!1,error:Error("Formbricks SDK loading timed out")})},1e4);i.onload=()=>{if(clearTimeout(t),globalThis.formbricks)return void e({ok:!0,data:void 0});let r=0,i=setInterval(()=>{globalThis.formbricks?(clearInterval(i),e({ok:!0,data:void 0})):++r>=50&&(clearInterval(i),e({ok:!1,error:Error("Formbricks SDK loaded but not available on globalThis")}))},10)},i.onerror=()=>{clearTimeout(t),e({ok:!1,error:Error("Failed to load Formbricks SDK")})}});return document.head.appendChild(i),a},o=async e=>{if(r)return void console.warn("🧱 Formbricks - Warning: Formbricks is already initializing.");let o=(e=>{let{appUrl:t,environmentId:r,workspaceId:i}=e;if(!t)return console.error("🧱 Formbricks - Error: appUrl is required"),null;if(!i&&!r)return console.error("🧱 Formbricks - Error: workspaceId or environmentId is required"),null;r&&!i&&console.warn("🧱 Formbricks - Warning: environmentId is deprecated and will be removed in a future version. Please use workspaceId instead.");let a=t.endsWith("/")?t.slice(0,-1):t;return i?{appUrl:a,workspaceId:i,...r?{environmentId:r}:{}}:{appUrl:a,environmentId:r}})(e);if(o){r=!0;try{let e=await a(o.appUrl),r=globalThis.formbricks;if(!e.ok||!r)return void console.error("🧱 Formbricks - Error: Failed to load Formbricks SDK");await r.setup({...o}),t=r,(()=>{for(;i.length>0;){let e=i.shift();if(!e||!t)break;if("function"!=typeof t[e.method]){console.error(`🧱 Formbricks - Error: Method ${e.method} does not exist on formbricks`);continue}t[e.method](...e.args)}})()}catch(e){t=null,console.error("🧱 Formbricks - Error: setup failed",e)}finally{r=!1}}},s=async(e,...r)=>{t?await t[e](...r):(console.warn("🧱 Formbricks - Warning: Formbricks not initialized. This method will be queued and executed after initialization."),i.push({method:e,args:r}))};e.s(["f",0,{setup:e=>o(e),setEmail:e=>s("setEmail",e),setAttribute:(e,t)=>s("setAttribute",e,t),setAttributes:e=>s("setAttributes",e),setLanguage:e=>s("setLanguage",e),setUserId:e=>s("setUserId",e),setNonce:e=>s("setNonce",e),track:(e,t)=>s("track",e,t),logout:()=>s("logout"),registerRouteChange:()=>s("registerRouteChange")}])},820783,e=>{"use strict";var t=e.i(271645);function r(e,t){if("function"==typeof e)return e(t);null!=e&&(e.current=t)}function i(...e){return t=>{let i=!1,a=e.map(e=>{let a=r(e,t);return i||"function"!=typeof a||(i=!0),a});if(i)return()=>{for(let t=0;t<a.length;t++){let i=a[t];"function"==typeof i?i():r(e[t],null)}}}}e.s(["Q",0,i,"j",0,function(...e){return t.useCallback(i(...e),e)}])},225913,e=>{"use strict";var t=e.i(207670);let r=e=>"boolean"==typeof e?`${e}`:0===e?"0":e,i=t.q;e.s(["f",0,(e,t)=>a=>{var o;if((null==t?void 0:t.variants)==null)return i(e,null==a?void 0:a.class,null==a?void 0:a.className);let{variants:s,defaultVariants:n}=t,l=Object.keys(s).map(e=>{let t=null==a?void 0:a[e],i=null==n?void 0:n[e];if(null===t)return null;let o=r(t)||r(i);return s[e][o]}),c=a&&Object.entries(a).reduce((e,t)=>{let[r,i]=t;return void 0===i||(e[r]=i),e},{});return i(e,l,null==t||null==(o=t.compoundVariants)?void 0:o.reduce((e,t)=>{let{class:r,className:i,...a}=t;return Object.entries(a).every(e=>{let[t,r]=e;return Array.isArray(r)?r.includes({...n,...c}[t]):({...n,...c})[t]===r})?[...e,r,i]:e},[]),null==a?void 0:a.class,null==a?void 0:a.className)}])},475254,e=>{"use strict";var t=e.i(271645);let r=(...e)=>e.filter((e,t,r)=>!!e&&""!==e.trim()&&r.indexOf(e)===t).join(" ").trim(),i=e=>{let t=e.replace(/^([A-Z])|[\s-_]+(\w)/g,(e,t,r)=>r?r.toUpperCase():t.toLowerCase());return t.charAt(0).toUpperCase()+t.slice(1)};var a={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};let o=(0,t.forwardRef)(({color:e="currentColor",size:i=24,strokeWidth:o=2,absoluteStrokeWidth:s,className:n="",children:l,iconNode:c,...d},u)=>(0,t.createElement)("svg",{ref:u,...a,width:i,height:i,stroke:e,strokeWidth:s?24*Number(o)/Number(i):o,className:r("lucide",n),...!l&&!(e=>{for(let t in e)if(t.startsWith("aria-")||"role"===t||"title"===t)return!0;return!1})(d)&&{"aria-hidden":"true"},...d},[...c.map(([e,r])=>(0,t.createElement)(e,r)),...Array.isArray(l)?l:[l]]));e.s(["f",0,(e,a)=>{let s=(0,t.forwardRef)(({className:s,...n},l)=>(0,t.createElement)(o,{ref:l,iconNode:a,className:r(`lucide-${i(e).replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase()}`,`lucide-${e}`,s),...n}));return s.displayName=i(e),s}],475254)},634831,e=>{"use strict";let t=(0,e.i(475254).f)("external-link",[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"M10 14 21 3",key:"gplh6r"}],["path",{d:"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",key:"a6xqqp"}]]);e.s(["f",0,t],634831)},531278,717521,e=>{"use strict";let t=(0,e.i(475254).f)("loader-circle",[["path",{d:"M21 12a9 9 0 1 1-6.219-8.56",key:"13zald"}]]);e.s(["f",0,t],717521),e.s(["f",0,t],531278)},252784,e=>{"use strict";let t=(0,e.i(475254).f)("maximize-2",[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"m21 3-7 7",key:"1l2asr"}],["path",{d:"m3 21 7-7",key:"tjx5ai"}],["path",{d:"M9 21H3v-6",key:"wtvkvv"}]]);e.s(["f",0,t],252784)},848226,e=>{"use strict";let t=(0,e.i(475254).f)("smartphone",[["rect",{width:"14",height:"20",x:"5",y:"2",rx:"2",ry:"2",key:"1yt0o3"}],["path",{d:"M12 18h.01",key:"mhygvu"}]]);e.s(["f",0,t],848226)},95187,(e,t,r)=>{"use strict";Object.defineProperty(r,"__esModule",{value:!0});var i={callServer:function(){return o.callServer},createServerReference:function(){return n.createServerReference},findSourceMapURL:function(){return s.findSourceMapURL}};for(var a in i)Object.defineProperty(r,a,{enumerable:!0,get:i[a]});let o=e.r(132120),s=e.r(92245),n=e.r(235326)},618566,(e,t,r)=>{t.exports=e.r(976562)},705766,e=>{"use strict";let t,r;var i,a=e.i(271645);let o={data:""},s=/(?:([\u0080-\uFFFF\w-%@]+) *:? *([^{;]+?);|([^;}{]*?) *{)|(}\s*)/g,n=/\/\*[^]*?\*\/|  +/g,l=/\n+/g,c=(e,t)=>{let r="",i="",a="";for(let o in e){let s=e[o];"@"==o[0]?"i"==o[1]?r=o+" "+s+";":i+="f"==o[1]?c(s,o):o+"{"+c(s,"k"==o[1]?"":t)+"}":"object"==typeof s?i+=c(s,t?t.replace(/([^,])+/g,e=>o.replace(/([^,]*:\S+\([^)]*\))|([^,])+/g,t=>/&/.test(t)?t.replace(/&/g,e):e?e+" "+t:t)):o):null!=s&&(o=/^--/.test(o)?o:o.replace(/[A-Z]/g,"-$&").toLowerCase(),a+=c.p?c.p(o,s):o+":"+s+";")}return r+(t&&a?t+"{"+a+"}":a)+i},d={},u=e=>{if("object"==typeof e){let t="";for(let r in e)t+=r+u(e[r]);return t}return e};function f(e){let t,r,i=this||{},a=e.call?e(i.p):e;return((e,t,r,i,a)=>{var o;let f=u(e),p=d[f]||(d[f]=(e=>{let t=0,r=11;for(;t<e.length;)r=101*r+e.charCodeAt(t++)>>>0;return"go"+r})(f));if(!d[p]){let t=f!==e?e:(e=>{let t,r,i=[{}];for(;t=s.exec(e.replace(n,""));)t[4]?i.shift():t[3]?(r=t[3].replace(l," ").trim(),i.unshift(i[0][r]=i[0][r]||{})):i[0][t[1]]=t[2].replace(l," ").trim();return i[0]})(e);d[p]=c(a?{["@keyframes "+p]:t}:t,r?"":"."+p)}let m=r&&d.g?d.g:null;return r&&(d.g=d[p]),o=d[p],m?t.data=t.data.replace(m,o):-1===t.data.indexOf(o)&&(t.data=i?o+t.data:t.data+o),p})(a.unshift?a.raw?(t=[].slice.call(arguments,1),r=i.p,a.reduce((e,i,a)=>{let o=t[a];if(o&&o.call){let e=o(r),t=e&&e.props&&e.props.className||/^go/.test(e)&&e;o=t?"."+t:e&&"object"==typeof e?e.props?"":c(e,""):!1===e?"":e}return e+i+(null==o?"":o)},"")):a.reduce((e,t)=>Object.assign(e,t&&t.call?t(i.p):t),{}):a,(e=>{if("object"==typeof window){let t=(e?e.querySelector("#_goober"):window._goober)||Object.assign(document.createElement("style"),{innerHTML:" ",id:"_goober"});return t.nonce=window.__nonce__,t.parentNode||(e||document.head).appendChild(t),t.firstChild}return e||o})(i.target),i.g,i.o,i.k)}let p,m,h,g=(f.bind({g:1}),f.bind({k:1}));function b(e,t){let r=this||{};return function(){let i=arguments;function a(o,s){let n=Object.assign({},o),l=n.className||a.className;r.p=Object.assign({theme:m&&m()},n),r.o=/ *go\d+/.test(l),n.className=f.apply(r,i)+(l?" "+l:""),t&&(n.ref=s);let c=e;return e[0]&&(c=n.as||e,delete n.as),h&&c[0]&&h(n),p(c,n)}return t?t(a):a}}var y=(e,t)=>"function"==typeof e?e(t):e,v=(t=0,()=>(++t).toString()),x=()=>{if(void 0===r&&"u">typeof window){let e=matchMedia("(prefers-reduced-motion: reduce)");r=!e||e.matches}return r},k="default",w=(e,t)=>{let{toastLimit:r}=e.settings;switch(t.type){case 0:return{...e,toasts:[t.toast,...e.toasts].slice(0,r)};case 1:return{...e,toasts:e.toasts.map(e=>e.id===t.toast.id?{...e,...t.toast}:e)};case 2:let{toast:i}=t;return w(e,{type:+!!e.toasts.find(e=>e.id===i.id),toast:i});case 3:let{toastId:a}=t;return{...e,toasts:e.toasts.map(e=>e.id===a||void 0===a?{...e,dismissed:!0,visible:!1}:e)};case 4:return void 0===t.toastId?{...e,toasts:[]}:{...e,toasts:e.toasts.filter(e=>e.id!==t.toastId)};case 5:return{...e,pausedAt:t.time};case 6:let o=t.time-(e.pausedAt||0);return{...e,pausedAt:void 0,toasts:e.toasts.map(e=>({...e,pauseDuration:e.pauseDuration+o}))}}},E=[],j={toasts:[],pausedAt:void 0,settings:{toastLimit:20}},_={},N=(e,t=k)=>{_[t]=w(_[t]||j,e),E.forEach(([e,r])=>{e===t&&r(_[t])})},C=e=>Object.keys(_).forEach(t=>N(e,t)),I=(e=k)=>t=>{N(t,e)},O={blank:4e3,error:4e3,success:2e3,loading:1/0,custom:4e3},z=e=>(t,r)=>{let i,a=((e,t="blank",r)=>({createdAt:Date.now(),visible:!0,dismissed:!1,type:t,ariaProps:{role:"status","aria-live":"polite"},message:e,pauseDuration:0,...r,id:(null==r?void 0:r.id)||v()}))(t,e,r);return I(a.toasterId||(i=a.id,Object.keys(_).find(e=>_[e].toasts.some(e=>e.id===i))))({type:2,toast:a}),a.id},F=(e,t)=>z("blank")(e,t);F.error=z("error"),F.success=z("success"),F.loading=z("loading"),F.custom=z("custom"),F.dismiss=(e,t)=>{let r={type:3,toastId:e};t?I(t)(r):C(r)},F.dismissAll=e=>F.dismiss(void 0,e),F.remove=(e,t)=>{let r={type:4,toastId:e};t?I(t)(r):C(r)},F.removeAll=e=>F.remove(void 0,e),F.promise=(e,t,r)=>{let i=F.loading(t.loading,{...r,...null==r?void 0:r.loading});return"function"==typeof e&&(e=e()),e.then(e=>{let a=t.success?y(t.success,e):void 0;return a?F.success(a,{id:i,...r,...null==r?void 0:r.success}):F.dismiss(i),e}).catch(e=>{let a=t.error?y(t.error,e):void 0;a?F.error(a,{id:i,...r,...null==r?void 0:r.error}):F.dismiss(i)}),e};var S=1e3,$=g`
from {
  transform: scale(0) rotate(45deg);
	opacity: 0;
}
to {
 transform: scale(1) rotate(45deg);
  opacity: 1;
}`,A=g`
from {
  transform: scale(0);
  opacity: 0;
}
to {
  transform: scale(1);
  opacity: 1;
}`,T=g`
from {
  transform: scale(0) rotate(90deg);
	opacity: 0;
}
to {
  transform: scale(1) rotate(90deg);
	opacity: 1;
}`,P=b("div")`
  width: 20px;
  opacity: 0;
  height: 20px;
  border-radius: 10px;
  background: ${e=>e.primary||"#ff4b4b"};
  position: relative;
  transform: rotate(45deg);

  animation: ${$} 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
  animation-delay: 100ms;

  &:after,
  &:before {
    content: '';
    animation: ${A} 0.15s ease-out forwards;
    animation-delay: 150ms;
    position: absolute;
    border-radius: 3px;
    opacity: 0;
    background: ${e=>e.secondary||"#fff"};
    bottom: 9px;
    left: 4px;
    height: 2px;
    width: 12px;
  }

  &:before {
    animation: ${T} 0.15s ease-out forwards;
    animation-delay: 180ms;
    transform: rotate(90deg);
  }
`,R=g`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`,D=b("div")`
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 2px solid;
  border-radius: 100%;
  border-color: ${e=>e.secondary||"#e0e0e0"};
  border-right-color: ${e=>e.primary||"#616161"};
  animation: ${R} 1s linear infinite;
`,U=g`
from {
  transform: scale(0) rotate(45deg);
	opacity: 0;
}
to {
  transform: scale(1) rotate(45deg);
	opacity: 1;
}`,M=g`
0% {
	height: 0;
	width: 0;
	opacity: 0;
}
40% {
  height: 0;
	width: 6px;
	opacity: 1;
}
100% {
  opacity: 1;
  height: 10px;
}`,L=b("div")`
  width: 20px;
  opacity: 0;
  height: 20px;
  border-radius: 10px;
  background: ${e=>e.primary||"#61d345"};
  position: relative;
  transform: rotate(45deg);

  animation: ${U} 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
  animation-delay: 100ms;
  &:after {
    content: '';
    box-sizing: border-box;
    animation: ${M} 0.2s ease-out forwards;
    opacity: 0;
    animation-delay: 200ms;
    position: absolute;
    border-right: 2px solid;
    border-bottom: 2px solid;
    border-color: ${e=>e.secondary||"#fff"};
    bottom: 6px;
    left: 6px;
    height: 10px;
    width: 6px;
  }
`,W=b("div")`
  position: absolute;
`,q=b("div")`
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  min-width: 20px;
  min-height: 20px;
`,B=g`
from {
  transform: scale(0.6);
  opacity: 0.4;
}
to {
  transform: scale(1);
  opacity: 1;
}`,H=b("div")`
  position: relative;
  transform: scale(0.6);
  opacity: 0.4;
  min-width: 20px;
  animation: ${B} 0.3s 0.12s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
`,V=({toast:e})=>{let{icon:t,type:r,iconTheme:i}=e;return void 0!==t?"string"==typeof t?a.createElement(H,null,t):t:"blank"===r?null:a.createElement(q,null,a.createElement(D,{...i}),"loading"!==r&&a.createElement(W,null,"error"===r?a.createElement(P,{...i}):a.createElement(L,{...i})))},K=b("div")`
  display: flex;
  align-items: center;
  background: #fff;
  color: #363636;
  line-height: 1.3;
  will-change: transform;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.1), 0 3px 3px rgba(0, 0, 0, 0.05);
  max-width: 350px;
  pointer-events: auto;
  padding: 8px 10px;
  border-radius: 8px;
`,Z=b("div")`
  display: flex;
  justify-content: center;
  margin: 4px 10px;
  color: inherit;
  flex: 1 1 auto;
  white-space: pre-line;
`,Q=a.memo(({toast:e,position:t,style:r,children:i})=>{let o=e.height?((e,t)=>{let r=e.includes("top")?1:-1,[i,a]=x()?["0%{opacity:0;} 100%{opacity:1;}","0%{opacity:1;} 100%{opacity:0;}"]:[`
0% {transform: translate3d(0,${-200*r}%,0) scale(.6); opacity:.5;}
100% {transform: translate3d(0,0,0) scale(1); opacity:1;}
`,`
0% {transform: translate3d(0,0,-1px) scale(1); opacity:1;}
100% {transform: translate3d(0,${-150*r}%,-1px) scale(.6); opacity:0;}
`];return{animation:t?`${g(i)} 0.35s cubic-bezier(.21,1.02,.73,1) forwards`:`${g(a)} 0.4s forwards cubic-bezier(.06,.71,.55,1)`}})(e.position||t||"top-center",e.visible):{opacity:0},s=a.createElement(V,{toast:e}),n=a.createElement(Z,{...e.ariaProps},y(e.message,e));return a.createElement(K,{className:e.className,style:{...o,...r,...e.style}},"function"==typeof i?i({icon:s,message:n}):a.createElement(a.Fragment,null,s,n))});i=a.createElement,c.p=void 0,p=i,m=void 0,h=void 0;var G=({id:e,className:t,style:r,onHeightUpdate:i,children:o})=>{let s=a.useCallback(t=>{if(t){let r=()=>{i(e,t.getBoundingClientRect().height)};r(),new MutationObserver(r).observe(t,{subtree:!0,childList:!0,characterData:!0})}},[e,i]);return a.createElement("div",{ref:s,className:t,style:r},o)},Y=f`
  z-index: 9999;
  > * {
    pointer-events: auto;
  }
`;e.s(["Toaster",0,({reverseOrder:e,position:t="top-center",toastOptions:r,gutter:i,children:o,toasterId:s,containerStyle:n,containerClassName:l})=>{let{toasts:c,handlers:d}=((e,t="default")=>{let{toasts:r,pausedAt:i}=((e={},t=k)=>{let[r,i]=(0,a.useState)(_[t]||j),o=(0,a.useRef)(_[t]);(0,a.useEffect)(()=>(o.current!==_[t]&&i(_[t]),E.push([t,i]),()=>{let e=E.findIndex(([e])=>e===t);e>-1&&E.splice(e,1)}),[t]);let s=r.toasts.map(t=>{var r,i,a;return{...e,...e[t.type],...t,removeDelay:t.removeDelay||(null==(r=e[t.type])?void 0:r.removeDelay)||(null==e?void 0:e.removeDelay),duration:t.duration||(null==(i=e[t.type])?void 0:i.duration)||(null==e?void 0:e.duration)||O[t.type],style:{...e.style,...null==(a=e[t.type])?void 0:a.style,...t.style}}});return{...r,toasts:s}})(e,t),o=(0,a.useRef)(new Map).current,s=(0,a.useCallback)((e,t=S)=>{if(o.has(e))return;let r=setTimeout(()=>{o.delete(e),n({type:4,toastId:e})},t);o.set(e,r)},[]);(0,a.useEffect)(()=>{if(i)return;let e=Date.now(),a=r.map(r=>{if(1/0===r.duration)return;let i=(r.duration||0)+r.pauseDuration-(e-r.createdAt);if(i<0){r.visible&&F.dismiss(r.id);return}return setTimeout(()=>F.dismiss(r.id,t),i)});return()=>{a.forEach(e=>e&&clearTimeout(e))}},[r,i,t]);let n=(0,a.useCallback)(I(t),[t]),l=(0,a.useCallback)(()=>{n({type:5,time:Date.now()})},[n]),c=(0,a.useCallback)((e,t)=>{n({type:1,toast:{id:e,height:t}})},[n]),d=(0,a.useCallback)(()=>{i&&n({type:6,time:Date.now()})},[i,n]),u=(0,a.useCallback)((e,t)=>{let{reverseOrder:i=!1,gutter:a=8,defaultPosition:o}=t||{},s=r.filter(t=>(t.position||o)===(e.position||o)&&t.height),n=s.findIndex(t=>t.id===e.id),l=s.filter((e,t)=>t<n&&e.visible).length;return s.filter(e=>e.visible).slice(...i?[l+1]:[0,l]).reduce((e,t)=>e+(t.height||0)+a,0)},[r]);return(0,a.useEffect)(()=>{r.forEach(e=>{if(e.dismissed)s(e.id,e.removeDelay);else{let t=o.get(e.id);t&&(clearTimeout(t),o.delete(e.id))}})},[r,s]),{toasts:r,handlers:{updateHeight:c,startPause:l,endPause:d,calculateOffset:u}}})(r,s);return a.createElement("div",{"data-rht-toaster":s||"",style:{position:"fixed",zIndex:9999,top:16,left:16,right:16,bottom:16,pointerEvents:"none",...n},className:l,onMouseEnter:d.startPause,onMouseLeave:d.endPause},c.map(r=>{let s,n,l=r.position||t,c=d.calculateOffset(r,{reverseOrder:e,gutter:i,defaultPosition:t}),u=(s=l.includes("top"),n=l.includes("center")?{justifyContent:"center"}:l.includes("right")?{justifyContent:"flex-end"}:{},{left:0,right:0,display:"flex",position:"absolute",transition:x()?void 0:"all 230ms cubic-bezier(.21,1.02,.73,1)",transform:`translateY(${c*(s?1:-1)}px)`,...s?{top:0}:{bottom:0},...n});return a.createElement(G,{id:r.id,key:r.id,onHeightUpdate:d.updateHeight,className:r.visible?Y:"",style:u},"custom"===r.type?y(r.message,r):o?o(r):a.createElement(Q,{toast:r,position:l}))}))},"default",0,F,"toast",0,F],705766)}]);